// cloudfunctions/adminWeb/app.js
// Web 管理后台 HTTP 云函数 — Express 应用
// GET  /       → 返回管理后台 HTML 页面
// POST /       → 处理 API 请求（body: { action, adminPassword, data, ... }）
// GET  /api    → 处理 API 请求（query params）
const express = require('express');
const tcb = require('@cloudbase/node-sdk');
const fs = require('fs');
const path = require('path');

// 初始化 CloudBase SDK（HTTP 函数中使用 @cloudbase/node-sdk）
// 使用当前部署环境，避免硬编码环境 ID 与小程序端不一致
const app = tcb.init({
  env: tcb.SYMBOL_CURRENT_ENV
});
const db = app.database();
const _ = db.command;

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin888';

// 集合名映射
const COLLECTION_MAP = {
  shop: 'content_shops',
  product: 'content_products',
  route: 'content_routes',
  facility: 'content_facilities',
  mural: 'content_murals'
};

const VALID_TYPES = ['shop', 'product', 'route', 'facility', 'mural'];

// ========== Express 应用 ==========
const server = express();
server.use(express.json({ limit: '10mb' }));
server.use(express.urlencoded({ extended: true }));

// CORS 中间件
server.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// GET / → 返回管理后台 HTML 页面
server.get('/', (req, res) => {
  try {
    const htmlPath = path.join(__dirname, 'admin-page.html');
    const html = fs.readFileSync(htmlPath, 'utf-8');
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (e) {
    return res.json({ code: -1, msg: '页面加载失败: ' + e.message });
  }
});

// POST / → 处理 API 请求
server.post('/', async (req, res) => {
  try {
    const result = await handleRequest(req.body || {});
    return res.json(result);
  } catch (err) {
    console.error('[adminWeb] POST 错误:', err);
    return res.json({ code: -1, msg: '服务器错误: ' + (err.message || '未知错误') });
  }
});

// GET /api → 处理 API 请求（query params，用于简单测试）
server.get('/api', async (req, res) => {
  try {
    const result = await handleRequest(req.query || {});
    return res.json(result);
  } catch (err) {
    console.error('[adminWeb] GET /api 错误:', err);
    return res.json({ code: -1, msg: '服务器错误: ' + (err.message || '未知错误') });
  }
});

// 健康检查
server.get('/health', (req, res) => {
  res.json({ code: 0, msg: 'ok', time: Date.now() });
});

// ========== 核心业务逻辑 ==========
async function handleRequest(event) {
  const { action, adminPassword, data } = event;

  // ping 不需要管理员密码
  if (action !== 'ping') {
    if (!adminPassword || adminPassword !== ADMIN_PASSWORD) {
      return { code: -1, msg: '无管理员权限，密码错误' };
    }
  }

  try {
    switch (action) {
      case 'ping':
        return { code: 0, msg: 'pong', time: Date.now() };

      // ========== 内容 CRUD ==========
      case 'list':
        return await listContent(event.type, event.limit, event.skip);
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

      // ========== 数据初始化 ==========
      case 'initData':
        return await initContentData();

      // ========== 问卷管理 ==========
      case 'surveyList':
        return await surveyList();
      case 'surveyDetail':
        return await surveyDetail(event.id);
      case 'surveyCreate':
        return await surveyCreate(data);
      case 'surveyUpdate':
        return await surveyUpdate(event.id, data);
      case 'surveyDelete':
        return await surveyDelete(event.id);
      case 'surveyToggle':
        return await surveyToggle(event.id, event.status);
      case 'surveyResponses':
        return await surveyResponses(event.id, event.limit, event.skip);
      case 'surveyStats':
        return await surveyStats(event.id);

      default:
        return { code: -1, msg: '未知操作: ' + action };
    }
  } catch (err) {
    console.error('[adminWeb] 操作失败:', action, err);
    return { code: -1, msg: '操作失败: ' + (err.message || '未知错误') };
  }
}

// ========== 内容管理 ==========

async function listContent(type, limit, skip) {
  if (!VALID_TYPES.includes(type)) {
    return { code: -1, msg: '无效类型: ' + type };
  }
  const col = COLLECTION_MAP[type];
  const maxLimit = Math.min(limit || 100, 1000);
  let q = db.collection(col);

  // sort 字段可能不存在，先尝试排序，失败则降级
  try {
    q = q.orderBy('sort', 'asc').orderBy('updateTime', 'desc');
  } catch (e) {
    q = q.orderBy('updateTime', 'desc');
  }

  const res = await q
    .limit(maxLimit)
    .skip(skip || 0)
    .get();
  return { code: 0, data: res.data, total: res.data.length };
}

async function getContent(type, id) {
  if (!VALID_TYPES.includes(type)) return { code: -1, msg: '无效类型' };
  const col = COLLECTION_MAP[type];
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
  delete updateData._id;
  delete updateData.type;

  try {
    await db.collection(col).doc(id).update({ data: updateData });
    return { code: 0, msg: '更新成功' };
  } catch (e) {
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

  try {
    const doc = await db.collection(col).doc(id).get();
    if (doc.data) {
      await deleteAssociatedFiles(doc.data);
    }
    await db.collection(col).doc(id).remove();
    return { code: 0, msg: '删除成功' };
  } catch (e) {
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
      let doc = null;
      try {
        const r = await db.collection(col).doc(id).get();
        doc = r.data;
      } catch (e) {
        const r = await db.collection(col).where({ id: id }).get();
        if (r.data.length > 0) doc = r.data[0];
      }
      if (doc) await deleteAssociatedFiles(doc);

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

async function deleteAssociatedFiles(doc) {
  const filesToDelete = [];
  if (doc.coverImage) filesToDelete.push(doc.coverImage);
  if (doc.images && Array.isArray(doc.images)) {
    filesToDelete.push(...doc.images);
  }
  const cloudFiles = filesToDelete.filter((f) => f && typeof f === 'string' && f.startsWith('cloud://'));
  if (cloudFiles.length > 0) {
    try {
      await app.deleteFile({ fileList: cloudFiles });
    } catch (e) {
      console.warn('[adminWeb] 删除关联文件失败:', e.message);
    }
  }
}

// ========== 用户数据查询 ==========

async function queryUserData(collection, limit, skip, filter) {
  const maxLimit = Math.min(limit || 50, 200);
  let query = db.collection(collection);

  // 应用过滤条件
  if (filter && filter.status) {
    query = query.where({ status: filter.status });
  }

  // count 也要应用同样的过滤条件
  const countQuery =
    filter && filter.status ? db.collection(collection).where({ status: filter.status }) : db.collection(collection);

  // createTime 可能不存在，降级处理
  let orderedQuery;
  try {
    orderedQuery = query.orderBy('createTime', 'desc');
  } catch (e) {
    orderedQuery = query;
  }

  const [dataRes, countRes] = await Promise.all([
    orderedQuery
      .limit(maxLimit)
      .skip(skip || 0)
      .get(),
    countQuery.count()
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
  const collections = [
    'content_shops',
    'content_products',
    'content_routes',
    'content_facilities',
    'content_murals',
    'bookings',
    'reviews',
    'feedback',
    'buy_list',
    'surveys',
    'survey_responses'
  ];

  const results = {};
  for (const col of collections) {
    try {
      const r = await db.collection(col).count();
      results[col] = r.total;
    } catch (e) {
      results[col] = 0;
    }
  }

  let pendingBookings = 0;
  let confirmedBookings = 0;
  try {
    const [p, c] = await Promise.all([
      db.collection('bookings').where({ status: '待确认' }).count(),
      db.collection('bookings').where({ status: '已确认' }).count()
    ]);
    pendingBookings = p.total;
    confirmedBookings = c.total;
  } catch (e) {
    /* ignore */
  }

  let unreadFeedback = 0;
  try {
    const uf = await db
      .collection('feedback')
      .where(_.or([{ status: '未处理' }, { status: _.exists(false) }]))
      .count();
    unreadFeedback = uf.total;
  } catch (e) {
    /* ignore */
  }

  return {
    code: 0,
    data: {
      contentStats: {
        shops: results.content_shops || 0,
        products: results.content_products || 0,
        routes: results.content_routes || 0,
        facilities: results.content_facilities || 0,
        murals: results.content_murals || 0
      },
      dataStats: {
        bookings: results.bookings || 0,
        pendingBookings,
        confirmedBookings,
        reviews: results.reviews || 0,
        feedback: results.feedback || 0,
        unreadFeedback,
        buyList: results.buy_list || 0,
        surveys: results.surveys || 0,
        surveyResponses: results.survey_responses || 0
      },
      totalContent:
        (results.content_shops || 0) +
        (results.content_products || 0) +
        (results.content_routes || 0) +
        (results.content_facilities || 0) +
        (results.content_murals || 0)
    }
  };
}

// ========== 数据初始化 ==========

async function initContentData() {
  const shops = [
    {
      id: 'shop-guotiao',
      name: '阿婆粿条汤',
      title: '阿婆粿条汤',
      coverText: '粿汤',
      tag: '老店 32 年',
      score: '4.8',
      starFills: ['100%', '100%', '100%', '100%', '80%'],
      desc: '清甜骨汤、现切粿条，适合作为清晨第一站。',
      coverClass: 'shop-card__photo--gold',
      images: [],
      sort: 1,
      status: 'active'
    },
    {
      id: 'shop-noodle',
      name: '古巷手工面',
      title: '古巷手工面',
      coverText: '手面',
      tag: '非遗手作',
      score: '4.7',
      starFills: ['100%', '100%', '100%', '100%', '70%'],
      desc: '开放式揉面窗口，适合拍摄短视频和亲子体验。',
      coverClass: 'shop-card__photo--green',
      images: [],
      sort: 2,
      status: 'active'
    },
    {
      id: 'shop-dingleguo',
      name: '鼎了粿老铺',
      title: '鼎了粿老铺',
      coverText: '鼎粿',
      tag: '非遗手作',
      score: '4.6',
      starFills: ['100%', '100%', '100%', '100%', '60%'],
      desc: '传统鼎了粿制作，潮汕特色小吃。',
      coverClass: 'shop-card__photo--red',
      images: [],
      sort: 3,
      status: 'active'
    }
  ];

  const products = [
    {
      id: 'farm-bamboo-shoots',
      name: '坪埔竹笋',
      title: '坪埔竹笋',
      label: '淘宝在售',
      coverTag: '淘宝在售',
      colorClass: 'product-card--red',
      mode: 'farm',
      eyebrow: '农产品展示',
      coverSummary: '鲜嫩脆爽、清甜无涩，采自高山晨露竹林，是春日限定的自然馈赠。',
      summary: '产自揭阳坪埔山区，海拔高、温差大，竹笋生长缓慢，肉质紧实、纤维细腻。当日采挖、冷链锁鲜。',
      compare: [
        { label: '口感', value: '清甜脆嫩、无渣无涩' },
        { label: '适合人群', value: '家庭主厨、健康饮食者、粤菜爱好者' },
        { label: '推荐做法', value: '白灼蘸酱油、煲汤、炒腊味' }
      ],
      storyPoints: [
        {
          title: '产地故事',
          desc: '坪埔村民世代守护竹林，坚持人工采挖，只取春笋初冒尖时最嫩一节。',
          imgLabel: '竹林采挖现场',
          emoji: '\u{1F38B}',
          color: '#6b8f5e'
        },
        {
          title: '图文亮点',
          desc: '可展示带泥鲜笋、剥壳对比、切片透光感及成菜色泽。',
          imgLabel: '鲜笋/成菜对比图',
          emoji: '\u{1F4F8}',
          color: '#d79a41'
        },
        {
          title: '现场玩法',
          desc: '支持「开箱验鲜」直播、限时预售和用户晒单返图。',
          imgLabel: '直播开箱截图',
          emoji: '\u{1F4FA}',
          color: '#bd5734'
        }
      ],
      comments: ['真的不涩！比超市买的嫩太多了，煮汤清甜到喝三碗。', '看到带露水的笋就下单了，果然没失望。'],
      images: [],
      sort: 1,
      status: 'active'
    },
    {
      id: 'farm-vegetable',
      name: '新亨菜脯',
      title: '新亨菜脯',
      label: '淘宝在售',
      coverTag: '淘宝在售',
      colorClass: 'product-card--green',
      mode: 'farm',
      eyebrow: '农产品展示',
      coverSummary: '咸香浓郁、口感脆韧，是潮汕家常必备佐餐佳品。',
      summary: '源自传统晒制工艺，自然风干，保留食材本味。',
      compare: [
        { label: '口感', value: '咸香爽脆' },
        { label: '适合人群', value: '家庭日常、游客伴手礼' },
        { label: '推荐做法', value: '炒饭、煮汤、配粥' }
      ],
      storyPoints: [
        {
          title: '产地故事',
          desc: '采用本地优质芥菜，经多道工序手工腌制，日晒夜露，风味独特。',
          imgLabel: '传统晒制场景',
          emoji: '\u2600\uFE0F',
          color: '#d79a41'
        },
        {
          title: '图文亮点',
          desc: '可展示切面纹理、包装细节和搭配菜肴效果。',
          imgLabel: '菜脯炒饭实拍',
          emoji: '\u{1F35A}',
          color: '#2f6b4f'
        },
        {
          title: '现场玩法',
          desc: '支持游客试吃、直播间下单和互动留言。',
          imgLabel: '直播试吃画面',
          emoji: '\u{1F4FA}',
          color: '#bd5734'
        }
      ],
      drama: { title: '短剧看点', desc: "围绕'妈妈的菜脯炒饭'拍摄30秒短剧情节。" },
      live: { title: '直播预告', time: '今晚 19:30', desc: '直播展示开袋即食、现炒试吃和礼盒组合推荐。' },
      comments: ['老味道，小时候的味道，一吃就停不下来。', '搭配白粥太香了，家里老人特别喜欢。'],
      images: [],
      sort: 2,
      status: 'active'
    },
    {
      id: 'farm-dongcai',
      name: '仙美冬菜',
      title: '仙美冬菜',
      label: '淘宝在售',
      coverTag: '淘宝在售',
      colorClass: 'product-card--gold',
      mode: 'farm',
      eyebrow: '农产品展示',
      coverSummary: '酱香醇厚、回甘明显，适合炖肉、拌面和礼品装。',
      summary: '精选本地种植芥菜，经古法发酵与日晒，风味层次丰富。',
      compare: [
        { label: '口感', value: '酱香浓郁、微咸回甘' },
        { label: '适合人群', value: '家庭餐桌、送礼长辈' },
        { label: '推荐做法', value: '炖肉、焖饭、拌面' }
      ],
      storyPoints: [
        {
          title: '产地故事',
          desc: '传承百年腌制技艺，冬季采收，慢工出细活。',
          imgLabel: '冬菜腌制工艺',
          emoji: '\u{1F96C}',
          color: '#5a7a96'
        },
        {
          title: '图文亮点',
          desc: '可展示酱色油润、包装质感和炖菜实拍。',
          imgLabel: '冬菜焖肉成品',
          emoji: '\u{1F356}',
          color: '#d79a41'
        },
        {
          title: '现场玩法',
          desc: '支持游客试吃、直播间拼单和评论互动。',
          imgLabel: '直播开坛画面',
          emoji: '\u{1F4FA}',
          color: '#bd5734'
        }
      ],
      drama: { title: '短剧看点', desc: "围绕'爷爷教孙子做冬菜焖猪肉'拍摄30秒短剧。" },
      live: { title: '直播预告', time: '今晚 19:30', desc: '直播展示开坛香气、现炖试吃和礼盒搭配建议。' },
      comments: ['香味扑鼻，炖肉超级提味！', '送长辈很体面，收到都说好。'],
      images: [],
      sort: 3,
      status: 'active'
    },
    {
      id: 'farm-oil',
      name: '仙美金桔',
      title: '仙美金桔',
      label: '淘宝在售',
      coverTag: '淘宝在售',
      colorClass: 'product-card--red',
      mode: 'farm',
      eyebrow: '农产品展示',
      coverSummary: '果皮金黄、清香怡人，可泡茶、入菜或制作蜜饯。',
      summary: '生长于阳光充足的丘陵地带，果实饱满，富含维C。',
      compare: [
        { label: '口感', value: '酸甜适中、清香回甘' },
        { label: '适合人群', value: '养生人群、女性、年轻消费者' },
        { label: '推荐做法', value: '泡水、入菜、蜜饯' }
      ],
      storyPoints: [
        {
          title: '产地故事',
          desc: '山地种植，天然无添加，采摘后手工清洗、去蒂处理。',
          imgLabel: '金桔果园实景',
          emoji: '\u{1F34A}',
          color: '#d79a41'
        },
        {
          title: '图文亮点',
          desc: '可展示金黄果皮、切片状态和泡水效果。',
          imgLabel: '金桔茶成品图',
          emoji: '\u{1F375}',
          color: '#6ba3cf'
        },
        {
          title: '现场玩法',
          desc: '支持游客试饮、直播间下单和留言分享饮用体验。',
          imgLabel: '直播泡制过程',
          emoji: '\u{1F4FA}',
          color: '#bd5734'
        }
      ],
      drama: { title: '短剧看点', desc: "围绕'返乡女孩用金桔泡茶给母亲喝'拍摄30秒短剧。" },
      live: { title: '直播预告', time: '今晚 19:30', desc: '直播展示切片泡水、现泡试饮和礼盒搭配。' },
      comments: ['泡水喝很清爽，嗓子不舒服时特别管用。', '包装精致，送朋友很有面子。'],
      images: [],
      sort: 4,
      status: 'active'
    },
    {
      id: 'farm-wulan',
      name: '仙美乌榄',
      title: '仙美乌榄',
      label: '淘宝在售',
      coverTag: '淘宝在售',
      colorClass: 'product-card--green',
      mode: 'farm',
      eyebrow: '农产品展示',
      coverSummary: '果肉紧实、咸鲜回甘，是潮汕传统调味佳品。',
      summary: '选用本地优质乌榄，经传统盐渍与日晒工艺制成，风味独特。',
      compare: [
        { label: '口感', value: '咸鲜微涩、回甘明显' },
        { label: '适合人群', value: '家庭厨房、美食爱好者' },
        { label: '推荐做法', value: '煲汤、炒菜、蘸碟' }
      ],
      storyPoints: [
        {
          title: '产地故事',
          desc: '生长于山坡林地，自然成熟后手工采摘，传统工艺腌制。',
          imgLabel: '乌榄树采摘场景',
          emoji: '\u{1FAD2}',
          color: '#4a5d3a'
        },
        {
          title: '图文亮点',
          desc: '可展示深色果身、切面纹理和使用场景图。',
          imgLabel: '乌榄炖汤成品',
          emoji: '\u{1F372}',
          color: '#d79a41'
        },
        {
          title: '现场玩法',
          desc: '支持游客试吃、直播间演示用途和互动问答。',
          imgLabel: '直播开罐试味',
          emoji: '\u{1F4FA}',
          color: '#bd5734'
        }
      ],
      drama: { title: '短剧看点', desc: "围绕'老奶奶用乌榄熬汤给孙子补身体'拍摄30秒短剧。" },
      live: { title: '直播预告', time: '今晚 19:30', desc: '直播展示开罐香气、现煮试吃和搭配建议。' },
      comments: ['煲汤提味神器，一勺就够了。', '小时候的味道，现在终于买到了。'],
      images: [],
      sort: 5,
      status: 'active'
    },
    {
      id: 'farm-cookie',
      name: '硕联糖葱薄饼',
      title: '硕联糖葱薄饼',
      label: '淘宝在售',
      coverTag: '淘宝在售',
      colorClass: 'product-card--gold',
      mode: 'farm',
      eyebrow: '农产品展示',
      coverSummary: '酥脆香甜、层次分明，传统潮汕小吃代表。',
      summary: '手工制作，糖葱蓬松，薄饼柔韧。',
      compare: [
        { label: '口感', value: '酥脆香甜、层次丰富' },
        { label: '适合人群', value: '亲子、游客、送礼' },
        { label: '推荐做法', value: '直接食用、搭配奶茶' }
      ],
      storyPoints: [
        {
          title: '产地故事',
          desc: '传承百年手工技艺，糖葱由麦芽糖拉丝而成，薄饼现擀现烤。',
          imgLabel: '糖葱拉丝过程',
          emoji: '\u{1F36C}',
          color: '#d79a41'
        },
        {
          title: '图文亮点',
          desc: '可展示糖葱拉丝过程、成品切面和礼盒包装。',
          imgLabel: '薄饼卷制成品',
          emoji: '\u{1F95E}',
          color: '#bd5734'
        },
        {
          title: '现场玩法',
          desc: '支持游客现场观看制作、试吃和直播间下单。',
          imgLabel: '现场制作直播',
          emoji: '\u{1F4FA}',
          color: '#2f6b4f'
        }
      ],
      drama: { title: '短剧看点', desc: "围绕'孩子在庙会上第一次吃糖葱薄饼'拍摄30秒短剧。" },
      live: { title: '直播预告', time: '今晚 19:30', desc: '直播展示糖葱拉丝、薄饼卷制、现烤试吃和礼盒拼单。' },
      comments: ['一口下去全是童年味道，太怀念了！', '包装精美，送人很有仪式感。'],
      images: [],
      sort: 6,
      status: 'active'
    }
  ];

  const routes = [
    {
      id: 'route-half-day',
      title: '半日人文古迹游',
      duration: '3.5小时',
      meta: '蓝田书院 → 凤山寺 → 硕和村古巷',
      stops: ['蓝田书院（朱熹讲学地）', '凤山寺（乾隆年建）', '硕和村古巷漫步'],
      highlight: '适合第一次到访游客',
      images: [],
      sort: 1,
      status: 'active'
    },
    {
      id: 'route-family',
      title: '亲子研学一日游',
      duration: '5小时',
      meta: '五房山竹林 → 英花村墙绘 → 糖葱薄饼手作',
      stops: ['五房山竹林徒步', '英花村创意墙绘打卡', '硕联糖葱薄饼手作体验'],
      highlight: '适合家庭周末体验',
      images: [],
      sort: 2,
      status: 'active'
    },
    {
      id: 'route-food',
      title: '美食寻味路线',
      duration: '2.5小时',
      meta: '粿条汤老店 → 仙美村菜脯 → 山货展销',
      stops: ['阿婆粿条汤（清甜骨汤）', '仙美村菜脯传统工艺', '坪埔竹笋/金桔油山货'],
      highlight: '适合吃货深度探访',
      images: [],
      sort: 3,
      status: 'active'
    },
    {
      id: 'route-folk',
      title: '民俗深度体验（正月）',
      duration: '全天',
      meta: '硕联摆猪羊 → 凤社迎老爷 → 英歌巡游',
      stops: ['硕联摆猪羊（省级非遗）', '凤社迎老爷巡游', '英歌舞街头表演'],
      highlight: '2026年正月限定',
      images: [],
      sort: 4,
      status: 'active'
    }
  ];

  const facilities = [
    {
      id: 'service-center',
      name: '游客服务中心',
      title: '游客服务中心',
      facilityType: '服务',
      type: '服务',
      desc: '咨询、休息、路线领取',
      images: [],
      sort: 1,
      status: 'active'
    },
    {
      id: 'service-parking',
      name: '古巷停车场',
      title: '古巷停车场',
      facilityType: '停车',
      type: '停车',
      desc: '约 48 个车位，靠近美食街入口',
      count: '48个',
      images: [],
      sort: 2,
      status: 'active'
    },
    {
      id: 'service-charging',
      name: '东埕充电站',
      title: '东埕充电站',
      facilityType: '充电',
      type: '充电',
      desc: '8 个快充桩，支持扫码支付',
      count: '8个',
      images: [],
      sort: 3,
      status: 'active'
    },
    {
      id: 'service-restroom',
      name: '墙绘广场洗手间',
      title: '墙绘广场洗手间',
      facilityType: '洗手间',
      type: '洗手间',
      desc: '靠近亲子墙绘区',
      images: [],
      sort: 4,
      status: 'active'
    },
    {
      id: 'service-market',
      name: '村口便民超市',
      title: '村口便民超市',
      facilityType: '超市',
      type: '超市',
      desc: '饮用水、雨具和简餐补给',
      images: [],
      sort: 5,
      status: 'active'
    }
  ];

  const murals = [
    {
      id: 'paint',
      title: '亲子墙绘上色',
      name: '亲子墙绘上色',
      location: '墙绘广场',
      time: '周六 10:00',
      remain: '剩余 8 位',
      desc: '适合亲子家庭参与，现场提供颜料、围裙和老师指导。',
      images: [],
      sort: 1,
      status: 'active'
    },
    {
      id: 'study',
      title: '农田沉浸研学',
      name: '农田沉浸研学',
      location: '五房山农田区',
      time: '周日 14:30',
      remain: '剩余 12 位',
      desc: '体验农田劳作，了解农耕文化，适合亲子家庭。',
      images: [],
      sort: 2,
      status: 'active'
    },
    {
      id: 'mural-rice-field',
      title: '稻田墙绘',
      name: '稻田墙绘',
      location: '英花村稻田旁',
      time: '全天开放',
      remain: '不限',
      desc: '大型稻田主题墙绘，金色稻浪与墙画融为一体，适合拍照打卡。',
      images: [],
      sort: 3,
      status: 'active'
    },
    {
      id: 'mural-old-lane',
      title: '古厝彩绘巷',
      name: '古厝彩绘巷',
      location: '硕和村古巷',
      time: '全天开放',
      remain: '不限',
      desc: '潮汕传统老厝墙绘艺术街区，漫步其中感受传统与现代的碰撞。',
      images: [],
      sort: 4,
      status: 'active'
    },
    {
      id: 'mural-family',
      title: '亲子上色墙',
      name: '亲子上色墙',
      location: '墙绘广场',
      time: '周末 9:00-17:00',
      remain: '剩余 20 位',
      desc: '亲子互动墙绘体验区，提供颜料工具，可自由创作上色。',
      images: [],
      sort: 5,
      status: 'active'
    },
    {
      id: 'mural-folk',
      title: '英歌舞墙绘',
      name: '英歌舞墙绘',
      location: '凤社村路口',
      time: '全天开放',
      remain: '不限',
      desc: '以潮汕英歌舞为主题的大型墙绘，展现非遗文化魅力。',
      images: [],
      sort: 6,
      status: 'active'
    }
  ];

  const dataMap = {
    shop: { collection: 'content_shops', data: shops },
    product: { collection: 'content_products', data: products },
    route: { collection: 'content_routes', data: routes },
    facility: { collection: 'content_facilities', data: facilities },
    mural: { collection: 'content_murals', data: murals }
  };

  const results = {};
  for (const [type, { collection, data }] of Object.entries(dataMap)) {
    results[type + 's'] = await importCollection(collection, data, type);
  }

  return { code: 0, msg: '数据初始化完成', data: results };
}

async function importCollection(collectionName, items, type) {
  let inserted = 0;
  let skipped = 0;

  for (const item of items) {
    try {
      const existing = await db.collection(collectionName).where({ id: item.id }).get();
      if (existing.data.length > 0) {
        await db
          .collection(collectionName)
          .doc(existing.data[0]._id)
          .update({
            data: { ...item, updateTime: Date.now() }
          });
        skipped++;
      } else {
        await db.collection(collectionName).add({
          data: { ...item, type: type, createTime: Date.now(), updateTime: Date.now() }
        });
        inserted++;
      }
    } catch (err) {
      try {
        await db.collection(collectionName).add({
          data: { ...item, type: type, createTime: Date.now(), updateTime: Date.now() }
        });
        inserted++;
      } catch (e2) {
        console.error('[initContentData] 导入失败:', item.id, e2.message);
      }
    }
  }
  return { collection: collectionName, inserted, skipped };
}

// ========== 问卷管理 ==========

async function surveyList() {
  const res = await db.collection('surveys').orderBy('createTime', 'desc').get();
  const list = await Promise.all(
    (res.data || []).map(async (item) => {
      let count = 0;
      try {
        const r = await db.collection('survey_responses').where({ surveyId: item._id }).count();
        count = r.total;
      } catch (e) {
        /* ignore */
      }
      return {
        _id: item._id,
        title: item.title,
        description: item.description,
        status: item.status,
        questionCount: (item.questions || []).length,
        responseCount: count,
        createTime: item.createTime,
        updateTime: item.updateTime
      };
    })
  );
  return { code: 0, data: list };
}

async function surveyDetail(id) {
  if (!id) return { code: -1, msg: '缺少问卷ID' };
  try {
    const res = await db.collection('surveys').doc(id).get();
    return { code: 0, data: res.data };
  } catch (e) {
    return { code: -1, msg: '问卷不存在' };
  }
}

async function surveyCreate(data) {
  if (!data || !data.title) return { code: -1, msg: '标题不能为空' };
  if (!data.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
    return { code: -1, msg: '至少需要一个问题' };
  }
  const now = Date.now();
  const doc = {
    title: data.title,
    description: data.description || '',
    questions: data.questions,
    status: 'draft',
    createTime: now,
    updateTime: now
  };
  const res = await db.collection('surveys').add({ data: doc });
  return { code: 0, data: { _id: res._id }, msg: '创建成功' };
}

async function surveyUpdate(id, data) {
  if (!id) return { code: -1, msg: '缺少问卷ID' };
  const updateData = {
    title: data.title,
    description: data.description || '',
    questions: data.questions,
    updateTime: Date.now()
  };
  try {
    await db.collection('surveys').doc(id).update({ data: updateData });
    return { code: 0, msg: '更新成功' };
  } catch (e) {
    return { code: -1, msg: '更新失败: ' + e.message };
  }
}

async function surveyDelete(id) {
  if (!id) return { code: -1, msg: '缺少问卷ID' };
  try {
    await db.collection('surveys').doc(id).remove();
    try {
      const responses = await db.collection('survey_responses').where({ surveyId: id }).get();
      for (const resp of responses.data || []) {
        await db.collection('survey_responses').doc(resp._id).remove();
      }
    } catch (e) {
      /* ignore */
    }
    return { code: 0, msg: '删除成功' };
  } catch (e) {
    return { code: -1, msg: '删除失败: ' + e.message };
  }
}

async function surveyToggle(id, status) {
  if (!id) return { code: -1, msg: '缺少问卷ID' };
  if (!['draft', 'published', 'closed'].includes(status)) {
    return { code: -1, msg: '无效状态' };
  }
  try {
    await db
      .collection('surveys')
      .doc(id)
      .update({ data: { status, updateTime: Date.now() } });
    return { code: 0, msg: '状态已更新' };
  } catch (e) {
    return { code: -1, msg: '操作失败: ' + e.message };
  }
}

async function surveyResponses(id, limit, skip) {
  if (!id) return { code: -1, msg: '缺少问卷ID' };
  const maxLimit = Math.min(limit || 100, 500);
  try {
    const [dataRes, countRes] = await Promise.all([
      db
        .collection('survey_responses')
        .where({ surveyId: id })
        .orderBy('submitTime', 'desc')
        .limit(maxLimit)
        .skip(skip || 0)
        .get(),
      db.collection('survey_responses').where({ surveyId: id }).count()
    ]);
    return { code: 0, data: dataRes.data, total: countRes.total };
  } catch (e) {
    return { code: -1, msg: '查询失败: ' + e.message };
  }
}

async function surveyStats(id) {
  if (!id) return { code: -1, msg: '缺少问卷ID' };
  try {
    const surveyRes = await db.collection('surveys').doc(id).get();
    const survey = surveyRes.data;
    if (!survey) return { code: -1, msg: '问卷不存在' };

    const responsesRes = await db.collection('survey_responses').where({ surveyId: id }).get();
    const responses = responsesRes.data || [];

    const stats = (survey.questions || []).map((q) => {
      const result = { questionId: q.id, title: q.title, type: q.type, total: responses.length };

      if (q.type === 'single' || q.type === 'multiple') {
        const counts = {};
        q.options.forEach((opt) => {
          counts[opt] = 0;
        });
        responses.forEach((resp) => {
          const ans = (resp.answers || []).find((a) => a.questionId === q.id);
          if (ans) {
            const vals = Array.isArray(ans.value) ? ans.value : [ans.value];
            vals.forEach((v) => {
              if (counts[v] !== undefined) counts[v]++;
            });
          }
        });
        result.options = q.options.map((opt) => ({
          label: opt,
          count: counts[opt],
          percent: responses.length > 0 ? Math.round((counts[opt] / responses.length) * 100) : 0
        }));
      } else {
        result.texts = responses
          .map((resp) => {
            const ans = (resp.answers || []).find((a) => a.questionId === q.id);
            return {
              text: ans ? ans.value || '' : '',
              nickName: resp.nickName || '匿名用户',
              submitTime: resp.submitTime
            };
          })
          .filter((item) => item.text.trim());
      }
      return result;
    });

    return { code: 0, data: { survey, total: responses.length, stats } };
  } catch (e) {
    return { code: -1, msg: '统计失败: ' + e.message };
  }
}

// ========== 启动服务器 ==========
const PORT = process.env.PORT || 9000;
server.listen(PORT, () => {
  console.log(`[adminWeb] Server running on port ${PORT}`);
});

module.exports = { server, handleRequest };
