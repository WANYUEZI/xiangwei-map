// cloudfunctions/adminWeb/index.js
// Web 管理后台云函数 — 内容管理 CRUD + 用户数据查询与管理
// 支持 HTTP 触发（浏览器直接 fetch 调用）+ 小程序 wx.cloud.callFunction 调用
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

const ADMIN_PASSWORD = 'admin888';

// CORS 响应头
const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400'
};

// 集合名映射
const COLLECTION_MAP = {
  shop: 'content_shops',
  product: 'content_products',
  route: 'content_routes',
  facility: 'content_facilities',
  activity: 'content_activities'
};

// 允许的内容类型
const VALID_TYPES = ['shop', 'product', 'route', 'facility', 'activity'];

exports.main = async (event, context) => {
  // ====== HTTP 触发模式 ======
  // 当通过 HTTP 调用时，event 会包含 httpMethod 字段
  if (event.httpMethod) {
    // 处理 CORS 预检请求
    if (event.httpMethod === 'OPTIONS') {
      return {
        statusCode: 204,
        headers: CORS_HEADERS,
        body: ''
      };
    }

    // 解析请求体
    let body = {};
    if (event.httpMethod === 'POST' && event.body) {
      try {
        body = JSON.parse(event.body);
      } catch (e) {
        return {
          statusCode: 200,
          headers: CORS_HEADERS,
          body: JSON.stringify({ code: -1, msg: '请求体格式错误: ' + e.message })
        };
      }
    } else if (event.httpMethod === 'GET') {
      // GET 请求从 queryString 取参数
      body = event.queryString || {};
    }

    // 用解析出的参数执行业务逻辑
    const result = await handleRequest(body);
    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify(result)
    };
  }

  // ====== 小程序直接调用模式（wx.cloud.callFunction）======
  return await handleRequest(event);
};

// ====== 核心业务逻辑（两种调用方式共用）======
async function handleRequest(event) {
  const { action, adminPassword, data } = event;

  // 除了 ping 之外都需要管理员密码
  if (action !== 'ping') {
    if (!adminPassword || adminPassword !== ADMIN_PASSWORD) {
      return { code: -1, msg: '无管理员权限，密码错误' };
    }
  }

  try {
    switch (action) {
      // ========== 连通性测试 ==========
      case 'ping':
        return { code: 0, msg: 'pong', time: Date.now() };

      // ========== 内容 CRUD ==========
      case 'list':
        return await listContent(event.type);
      case 'get':
        return await getContent(event.type, event.id);
      case 'add':
        return await addContent(event.type, data);
      case 'update':
        return await updateContent(event.type, event.id, data);
      case 'delete':
        return await deleteContent(event.type, event.id);
      case 'batchDelete':
        return await batchDeleteContent(event.type, event.ids);

      // ========== 用户数据查询 ==========
      case 'bookings':
        return await queryUserData('bookings', event.limit, event.skip, event.filter);
      case 'reviews':
        return await queryUserData('reviews', event.limit, event.skip, event.filter);
      case 'feedback':
        return await queryUserData('feedback', event.limit, event.skip, event.filter);
      case 'buyList':
        return await queryUserData('buy_list', event.limit, event.skip);

      // ========== 用户数据操作 ==========
      case 'updateBooking':
        return await updateDocField('bookings', event.id, { status: event.status });
      case 'deleteReview':
        return await deleteDoc('reviews', event.id);
      case 'updateFeedback':
        return await updateDocField('feedback', event.id, {
          status: event.status,
          reply: event.reply || ''
        });

      // ========== 统计 ==========
      case 'stats':
        return await getStats();

      default:
        return { code: -1, msg: '未知操作: ' + action };
    }
  } catch (err) {
    console.error('[adminWeb] 操作失败:', action, err);
    return { code: -1, msg: '操作失败: ' + (err.message || '未知错误') };
  }
}

// ========== 内容管理 ==========

async function listContent(type) {
  if (!VALID_TYPES.includes(type)) {
    return { code: -1, msg: '无效类型: ' + type };
  }
  const col = COLLECTION_MAP[type];
  const res = await db.collection(col)
    .orderBy('sort', 'asc')
    .orderBy('updateTime', 'desc')
    .get();
  return { code: 0, data: res.data, total: res.data.length };
}

async function getContent(type, id) {
  if (!VALID_TYPES.includes(type)) return { code: -1, msg: '无效类型' };
  const col = COLLECTION_MAP[type];
  // 支持 _id 或自定义 id
  let res;
  try {
    res = await db.collection(col).doc(id).get();
    if (res.data) return { code: 0, data: res.data };
  } catch (e) {
    // 尝试按自定义 id 字段查找
  }
  const byId = await db.collection(col).where({ id: id }).get();
  if (byId.data.length > 0) return { code: 0, data: byId.data[0] };
  return { code: -1, msg: '记录不存在' };
}

async function addContent(type, data) {
  if (!VALID_TYPES.includes(type)) return { code: -1, msg: '无效类型' };
  if (!data || !data.title) return { code: -1, msg: '标题不能为空' };

  const col = COLLECTION_MAP[type];
  const now = Date.now();
  const doc = {
    ...data,
    type: type,
    status: data.status || 'active',
    sort: typeof data.sort === 'number' ? data.sort : 999,
    createTime: data.createTime || now,
    updateTime: now
  };

  const res = await db.collection(col).add({ data: doc });
  return { code: 0, data: { _id: res._id, ...doc }, msg: '添加成功' };
}

async function updateContent(type, id, data) {
  if (!VALID_TYPES.includes(type)) return { code: -1, msg: '无效类型' };
  if (!id) return { code: -1, msg: '缺少记录ID' };

  const col = COLLECTION_MAP[type];
  const updateData = {
    ...data,
    updateTime: Date.now()
  };
  // 不让外部修改 _id 和 type
  delete updateData._id;
  delete updateData.type;

  // 尝试按 _id 更新
  try {
    await db.collection(col).doc(id).update({ data: updateData });
    return { code: 0, msg: '更新成功' };
  } catch (e) {
    // 尝试按自定义 id 查找并更新
    const found = await db.collection(col).where({ id: id }).get();
    if (found.data.length > 0) {
      await db.collection(col).doc(found.data[0]._id).update({ data: updateData });
      return { code: 0, msg: '更新成功' };
    }
    return { code: -1, msg: '记录不存在或更新失败' };
  }
}

async function deleteContent(type, id) {
  if (!VALID_TYPES.includes(type)) return { code: -1, msg: '无效类型' };
  if (!id) return { code: -1, msg: '缺少记录ID' };

  const col = COLLECTION_MAP[type];

  // 同时删除关联的云存储图片
  try {
    const doc = await db.collection(col).doc(id).get();
    if (doc.data) {
      await deleteAssociatedFiles(doc.data);
    }
    await db.collection(col).doc(id).remove();
    return { code: 0, msg: '删除成功' };
  } catch (e) {
    // 尝试按自定义 id 查找并删除
    const found = await db.collection(col).where({ id: id }).get();
    if (found.data.length > 0) {
      const doc = found.data[0];
      await deleteAssociatedFiles(doc);
      await db.collection(col).doc(doc._id).remove();
      return { code: 0, msg: '删除成功' };
    }
    return { code: -1, msg: '记录不存在或删除失败' };
  }
}

async function batchDeleteContent(type, ids) {
  if (!VALID_TYPES.includes(type)) return { code: -1, msg: '无效类型' };
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return { code: -1, msg: '缺少要删除的ID列表' };
  }

  const col = COLLECTION_MAP[type];
  let success = 0;
  let failed = 0;

  for (const id of ids) {
    try {
      // 先获取文档以删除关联图片
      let doc = null;
      try {
        const r = await db.collection(col).doc(id).get();
        doc = r.data;
      } catch (e) {
        const r = await db.collection(col).where({ id: id }).get();
        if (r.data.length > 0) doc = r.data[0];
      }
      if (doc) await deleteAssociatedFiles(doc);

      // 删除文档
      try {
        await db.collection(col).doc(id).remove();
      } catch (e) {
        if (doc && doc._id) {
          await db.collection(col).doc(doc._id).remove();
        } else {
          throw e;
        }
      }
      success++;
    } catch (e) {
      failed++;
    }
  }

  return { code: 0, msg: `成功删除 ${success} 条，失败 ${failed} 条`, data: { success, failed } };
}

// 删除关联的云存储文件
async function deleteAssociatedFiles(doc) {
  const filesToDelete = [];
  if (doc.coverImage) filesToDelete.push(doc.coverImage);
  if (doc.images && Array.isArray(doc.images)) {
    filesToDelete.push(...doc.images);
  }
  // 过滤出云存储 fileID
  const cloudFiles = filesToDelete.filter(f => f && typeof f === 'string' && f.startsWith('cloud://'));
  if (cloudFiles.length > 0) {
    try {
      await cloud.deleteFile({ fileList: cloudFiles });
    } catch (e) {
      console.warn('[adminWeb] 删除关联文件失败:', e.message);
    }
  }
}

// ========== 用户数据查询 ==========

async function queryUserData(collection, limit, skip, filter) {
  const maxLimit = Math.min(limit || 50, 200);
  let query = db.collection(collection).orderBy('createTime', 'desc');

  if (filter && filter.status) {
    query = query.where({ status: filter.status });
  }

  const [dataRes, countRes] = await Promise.all([
    query.limit(maxLimit).skip(skip || 0).get(),
    db.collection(collection).count()
  ]);

  return {
    code: 0,
    data: dataRes.data,
    total: countRes.total
  };
}

// ========== 用户数据操作 ==========

async function updateDocField(collection, id, fields) {
  if (!id) return { code: -1, msg: '缺少ID' };
  try {
    await db.collection(collection).doc(id).update({ data: fields });
    return { code: 0, msg: '更新成功' };
  } catch (e) {
    return { code: -1, msg: '更新失败: ' + e.message };
  }
}

async function deleteDoc(collection, id) {
  if (!id) return { code: -1, msg: '缺少ID' };
  try {
    await db.collection(collection).doc(id).remove();
    return { code: 0, msg: '删除成功' };
  } catch (e) {
    return { code: -1, msg: '删除失败: ' + e.message };
  }
}

// ========== 统计 ==========

async function getStats() {
  const collections = ['content_shops', 'content_products', 'content_routes',
    'content_facilities', 'content_activities', 'bookings', 'reviews', 'feedback', 'buy_list'];

  const results = {};
  for (const col of collections) {
    try {
      const r = await db.collection(col).count();
      results[col] = r.total;
    } catch (e) {
      results[col] = 0;
    }
  }

  // 各状态预约统计
  let pendingBookings = 0;
  let confirmedBookings = 0;
  try {
    const [p, c] = await Promise.all([
      db.collection('bookings').where({ status: '待确认' }).count(),
      db.collection('bookings').where({ status: '已确认' }).count()
    ]);
    pendingBookings = p.total;
    confirmedBookings = c.total;
  } catch (e) { /* ignore */ }

  // 未处理反馈
  let unreadFeedback = 0;
  try {
    const uf = await db.collection('feedback').where(
      _.or([{ status: '未处理' }, { status: _.exists(false) }])
    ).count();
    unreadFeedback = uf.total;
  } catch (e) { /* ignore */ }

  return {
    code: 0,
    data: {
      contentStats: {
        shops: results.content_shops || 0,
        products: results.content_products || 0,
        routes: results.content_routes || 0,
        facilities: results.content_facilities || 0,
        activities: results.content_activities || 0
      },
      dataStats: {
        bookings: results.bookings || 0,
        pendingBookings,
        confirmedBookings,
        reviews: results.reviews || 0,
        feedback: results.feedback || 0,
        unreadFeedback,
        buyList: results.buy_list || 0
      },
      totalContent: (results.content_shops || 0) + (results.content_products || 0) +
        (results.content_routes || 0) + (results.content_facilities || 0) +
        (results.content_activities || 0)
    }
  };
}
