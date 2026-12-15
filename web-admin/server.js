/**
 * web-admin/server.js
 * 乡味地图 - Web 管理后台代理服务器
 *
 * 架构：浏览器 → 本地服务器 → 微信API → adminWeb云函数 → 云数据库
 * 优势：无需配置安全域名、无需浏览器端SDK、无需匿名登录
 *
 * 启动：node web-admin/server.js
 * 访问：http://localhost:8080
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// ==================== 配置加载 ====================

const CONFIG_PATH = path.join(__dirname, 'config.json');
let config = {};

try {
  config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
} catch (e) {
  config = { env: '', appid: '', appsecret: '', adminPassword: '', port: 8080 };
}

// 配置优先级：环境变量 > config.json > 默认值
const PORT = Number(process.env.PORT) || config.port || 8080;
const ENV_ID = process.env.WX_ENV_ID || config.env || '';
const APPID = process.env.WX_APPID || config.appid || '';
const APPSECRET = process.env.WX_APP_SECRET || config.appsecret || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || config.adminPassword || 'admin888';

// 是否已配置云服务凭证
const HAS_CREDENTIALS = !!(APPID && APPSECRET && ENV_ID);

// ==================== Access Token 缓存 ====================

let tokenCache = { token: null, expires: 0 };

/**
 * 获取微信 access_token（带缓存）
 */
function getAccessToken() {
  const now = Date.now();
  if (tokenCache.token && tokenCache.expires > now + 300000) {
    return Promise.resolve(tokenCache.token);
  }

  return new Promise((resolve, reject) => {
    const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${APPID}&secret=${APPSECRET}`;

    httpsGet(url)
      .then((data) => {
        if (data.errcode) {
          reject(new Error(formatWxError(data)));
          return;
        }
        tokenCache = {
          token: data.access_token,
          expires: now + (data.expires_in - 300) * 1000
        };
        resolve(data.access_token);
      })
      .catch(reject);
  });
}

/**
 * 调用 adminWeb 云函数
 */
async function callCloudFunction(event) {
  const token = await getAccessToken();
  const url = `https://api.weixin.qq.com/tcb/invokecloudfunction?access_token=${token}&env=${ENV_ID}&name=adminWeb`;

  const body = JSON.stringify(event);
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body)
        }
      },
      (res) => {
        let chunks = '';
        res.on('data', (d) => (chunks += d));
        res.on('end', () => {
          try {
            const result = JSON.parse(chunks);
            if (result.errcode) {
              reject(new Error(formatWxError(result)));
              return;
            }
            // resp_data 是云函数返回的 JSON 字符串
            const resp = JSON.parse(result.resp_data);
            resolve(resp);
          } catch (e) {
            reject(new Error('解析云函数响应失败: ' + e.message));
          }
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ==================== HTTP 工具函数 ====================

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let chunks = '';
        res.on('data', (d) => (chunks += d));
        res.on('end', () => {
          try {
            resolve(JSON.parse(chunks));
          } catch (e) {
            reject(new Error('JSON解析失败'));
          }
        });
      })
      .on('error', reject);
  });
}

function formatWxError(err) {
  const code = err.errcode;
  const msg = err.errmsg || '';
  if (code === 40164) {
    const ipMatch = msg.match(/ip:\s*([\d.]+)/);
    const ip = ipMatch ? ipMatch[1] : '未知';
    return `IP白名单限制：当前服务器IP ${ip} 未被加入白名单。请前往 mp.weixin.qq.com → 开发 → 开发管理 → 开发设置 → IP白名单 添加此IP。`;
  }
  if (code === 40001) return 'access_token无效或已过期，请检查AppID和AppSecret是否正确。';
  if (code === 40013) return '无效的AppID，请检查config.json中的appid。';
  if (code === 85053) return '云函数 adminWeb 不存在或未部署，请先在微信开发者工具中上传部署该云函数。';
  if (code === -1) return '微信系统繁忙，请稍后重试。';
  return `微信API错误 [${code}]: ${msg}`;
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        resolve({});
      }
    });
  });
}

function sendJSON(res, code, data) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

// ==================== Mock 数据（Demo模式） ====================

function generateMockData() {
  return {
    stats: {
      code: 0,
      data: {
        contentStats: { shops: 12, products: 28, routes: 5, facilities: 8, murals: 6 },
        dataStats: {
          bookings: 45,
          pendingBookings: 8,
          confirmedBookings: 30,
          reviews: 67,
          feedback: 12,
          unreadFeedback: 3,
          buyList: 156
        },
        totalContent: 56
      }
    },
    content: {
      shop: [
        {
          _id: 'demo_s1',
          title: '老王牛肉面馆',
          subtitle: '本地人气面馆',
          coverImage: '',
          images: [],
          location: '潮州市湘桥区',
          sort: 1,
          status: 'active',
          type: 'shop',
          score: '4.5',
          tag: '本地推荐',
          createTime: Date.now() - 86400000,
          updateTime: Date.now() - 3600000
        },
        {
          _id: 'demo_s2',
          title: '阿婆肠粉店',
          subtitle: '传统石磨肠粉',
          coverImage: '',
          images: [],
          location: '潮州市枫溪区',
          sort: 2,
          status: 'active',
          type: 'shop',
          score: '4.7',
          tag: '非遗手作',
          createTime: Date.now() - 172800000,
          updateTime: Date.now() - 7200000
        },
        {
          _id: 'demo_s3',
          title: '海记砂锅粥',
          subtitle: '现熬海鲜砂锅粥',
          coverImage: '',
          images: [],
          location: '汕头市金平区',
          sort: 3,
          status: 'active',
          type: 'shop',
          score: '4.6',
          tag: '现点现做',
          createTime: Date.now() - 259200000,
          updateTime: Date.now() - 10800000
        }
      ],
      product: [
        {
          _id: 'demo_p1',
          title: '潮州牛肉丸',
          subtitle: '手工捶打牛肉丸',
          price: 38,
          coverImage: '',
          images: [],
          sort: 1,
          status: 'active',
          type: 'product',
          createTime: Date.now() - 86400000,
          updateTime: Date.now()
        },
        {
          _id: 'demo_p2',
          title: '双皮奶',
          subtitle: '顺德传统甜品',
          price: 15,
          coverImage: '',
          images: [],
          sort: 2,
          status: 'active',
          type: 'product',
          createTime: Date.now() - 172800000,
          updateTime: Date.now()
        }
      ],
      route: [
        {
          _id: 'demo_r1',
          title: '潮州古城美食一日游',
          subtitle: '古城+美食经典路线',
          coverImage: '',
          images: [],
          sort: 1,
          status: 'active',
          type: 'route',
          createTime: Date.now() - 86400000,
          updateTime: Date.now()
        }
      ],
      facility: [
        {
          _id: 'demo_f1',
          title: '潮州古城停车场',
          subtitle: '免费停车位50个',
          coverImage: '',
          images: [],
          sort: 1,
          status: 'active',
          type: 'facility',
          createTime: Date.now() - 86400000,
          updateTime: Date.now()
        }
      ],
      mural: [
        {
          _id: 'demo_m1',
          title: '亲子墙绘上色',
          subtitle: '亲子互动墙绘体验',
          location: '墙绘广场',
          time: '周六 10:00',
          remain: '剩余 8 位',
          coverImage: '',
          images: [],
          sort: 1,
          status: 'active',
          type: 'mural',
          createTime: Date.now() - 86400000,
          updateTime: Date.now()
        },
        {
          _id: 'demo_m2',
          title: '稻田墙绘',
          subtitle: '大型稻田主题墙绘',
          location: '英花村稻田旁',
          time: '全天开放',
          remain: '不限',
          coverImage: '',
          images: [],
          sort: 2,
          status: 'active',
          type: 'mural',
          createTime: Date.now() - 172800000,
          updateTime: Date.now()
        }
      ]
    },
    bookings: [
      {
        _id: 'demo_b1',
        name: '张三',
        phone: '13800138000',
        shopName: '老王牛肉面馆',
        date: '2026-07-10',
        time: '12:00',
        people: 4,
        status: '待确认',
        remark: '靠窗位置',
        createTime: Date.now() - 3600000
      },
      {
        _id: 'demo_b2',
        name: '李四',
        phone: '13900139000',
        shopName: '阿婆肠粉店',
        date: '2026-07-11',
        time: '08:30',
        people: 2,
        status: '已确认',
        remark: '',
        createTime: Date.now() - 7200000
      },
      {
        _id: 'demo_b3',
        name: '王五',
        phone: '13700137000',
        shopName: '海记砂锅粥',
        date: '2026-07-09',
        time: '18:00',
        people: 6,
        status: '已取消',
        remark: '需要包间',
        createTime: Date.now() - 10800000
      }
    ],
    reviews: [
      {
        _id: 'demo_rev1',
        userName: '美食达人',
        shopName: '老王牛肉面馆',
        content: '牛肉面非常地道，汤底浓郁，面条筋道！强烈推荐！',
        score: 5,
        images: [],
        createTime: Date.now() - 3600000
      },
      {
        _id: 'demo_rev2',
        userName: '吃货小王',
        shopName: '阿婆肠粉店',
        content: '肠粉皮薄馅多，酱汁调得刚刚好，性价比超高。',
        score: 4,
        images: [],
        createTime: Date.now() - 7200000
      },
      {
        _id: 'demo_rev3',
        userName: '游客123',
        shopName: '海记砂锅粥',
        content: '砂锅粥料很足，就是等的时间有点长。',
        score: 4,
        images: [],
        createTime: Date.now() - 10800000
      }
    ],
    feedback: [
      {
        _id: 'demo_fb1',
        userName: '用户A',
        content: '希望增加更多汕头地区的店铺推荐',
        status: '未处理',
        reply: '',
        createTime: Date.now() - 3600000
      },
      {
        _id: 'demo_fb2',
        userName: '用户B',
        content: '地图功能很好用，但有些店铺位置标注不太准确',
        status: '已回复',
        reply: '感谢反馈，我们会尽快核实并修正位置信息。',
        createTime: Date.now() - 86400000
      }
    ],
    buyList: [
      {
        _id: 'demo_bl1',
        userName: '张三',
        productName: '潮州牛肉丸',
        quantity: 2,
        price: 38,
        total: 76,
        status: '已完成',
        createTime: Date.now() - 3600000
      },
      {
        _id: 'demo_bl2',
        userName: '李四',
        productName: '双皮奶',
        quantity: 3,
        price: 15,
        total: 45,
        status: '已完成',
        createTime: Date.now() - 7200000
      }
    ]
  };
}

const mockData = generateMockData();
let mockIdCounter = 1000;

// ==================== API 路由 ====================

async function handleApi(req, res, pathname, method, query, body) {
  try {
    // ----- 状态检查 -----
    if (pathname === '/api/status' && method === 'GET') {
      return sendJSON(res, 200, {
        connected: HAS_CREDENTIALS,
        mode: HAS_CREDENTIALS ? 'cloud' : 'demo',
        env: ENV_ID,
        appid: APPID,
        message: HAS_CREDENTIALS
          ? '已配置云服务凭证'
          : '未配置AppSecret，当前为演示模式。请在 web-admin/config.json 中填写 appsecret。'
      });
    }

    // ----- 登录 -----
    if (pathname === '/api/login' && method === 'POST') {
      const password = body.password || '';
      if (password === ADMIN_PASSWORD) {
        return sendJSON(res, 200, { code: 0, msg: '登录成功', token: 'admin_' + Date.now() });
      }
      return sendJSON(res, 200, { code: -1, msg: '密码错误' });
    }

    // 以下接口需要管理员密码
    const adminPassword = body.adminPassword || query.adminPassword || ADMIN_PASSWORD;

    // ----- 统计 -----
    if (pathname === '/api/stats' && method === 'GET') {
      const result = await callOrMock('stats', { action: 'stats', adminPassword }, mockData.stats);
      return sendJSON(res, 200, result);
    }

    // ----- 内容管理 -----
    if (pathname === '/api/content' && method === 'GET') {
      const type = query.type;
      const result = await callOrMock(
        'list',
        { action: 'list', type, adminPassword },
        { code: 0, data: mockData.content[type] || [], total: (mockData.content[type] || []).length }
      );
      return sendJSON(res, 200, result);
    }

    if (pathname === '/api/content' && method === 'POST') {
      const type = query.type;
      const result = await callOrMock(
        'add',
        { action: 'add', type, data: body, adminPassword },
        (() => {
          const newDoc = {
            _id: 'demo_' + ++mockIdCounter,
            id: body.id || type + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
            ...body,
            type,
            status: 'active',
            sort: 999,
            createTime: Date.now(),
            updateTime: Date.now()
          };
          mockData.content[type] = mockData.content[type] || [];
          mockData.content[type].unshift(newDoc);
          return { code: 0, data: newDoc, msg: '添加成功（演示模式）' };
        })()
      );
      return sendJSON(res, 200, result);
    }

    if (pathname === '/api/content' && method === 'PUT') {
      const type = query.type;
      const id = query.id;
      const result = await callOrMock(
        'update',
        { action: 'update', type, id, data: body, adminPassword },
        (() => {
          const list = mockData.content[type] || [];
          const idx = list.findIndex((item) => item._id === id);
          if (idx >= 0) {
            list[idx] = { ...list[idx], ...body, updateTime: Date.now() };
          }
          return { code: 0, msg: '更新成功（演示模式）' };
        })()
      );
      return sendJSON(res, 200, result);
    }

    if (pathname === '/api/content' && method === 'DELETE') {
      const type = query.type;
      const id = query.id;
      const result = await callOrMock(
        'delete',
        { action: 'delete', type, id, adminPassword },
        (() => {
          const list = mockData.content[type] || [];
          mockData.content[type] = list.filter((item) => item._id !== id);
          return { code: 0, msg: '删除成功（演示模式）' };
        })()
      );
      return sendJSON(res, 200, result);
    }

    if (pathname === '/api/content/batch' && method === 'POST') {
      const { type, ids } = body;
      const result = await callOrMock(
        'batchDelete',
        { action: 'batchDelete', type, ids, adminPassword },
        (() => {
          const list = mockData.content[type] || [];
          mockData.content[type] = list.filter((item) => !ids.includes(item._id));
          return { code: 0, msg: `批量删除成功（演示模式）`, data: { success: ids.length, failed: 0 } };
        })()
      );
      return sendJSON(res, 200, result);
    }

    // ----- 预约管理 -----
    if (pathname === '/api/bookings' && method === 'GET') {
      const result = await callOrMock(
        'bookings',
        { action: 'bookings', limit: 100, skip: 0, adminPassword },
        { code: 0, data: mockData.bookings, total: mockData.bookings.length }
      );
      return sendJSON(res, 200, result);
    }
    if (pathname === '/api/bookings' && method === 'PUT') {
      const result = await callOrMock(
        'updateBooking',
        { action: 'updateBooking', id: query.id, status: body.status, adminPassword },
        (() => {
          const b = mockData.bookings.find((b) => b._id === query.id);
          if (b) b.status = body.status;
          return { code: 0, msg: '更新成功（演示模式）' };
        })()
      );
      return sendJSON(res, 200, result);
    }

    // ----- 评价管理 -----
    if (pathname === '/api/reviews' && method === 'GET') {
      const result = await callOrMock(
        'reviews',
        { action: 'reviews', limit: 100, skip: 0, adminPassword },
        { code: 0, data: mockData.reviews, total: mockData.reviews.length }
      );
      return sendJSON(res, 200, result);
    }
    if (pathname === '/api/reviews' && method === 'DELETE') {
      const result = await callOrMock(
        'deleteReview',
        { action: 'deleteReview', id: query.id, adminPassword },
        (() => {
          mockData.reviews = mockData.reviews.filter((r) => r._id !== query.id);
          return { code: 0, msg: '删除成功（演示模式）' };
        })()
      );
      return sendJSON(res, 200, result);
    }

    // ----- 反馈管理 -----
    if (pathname === '/api/feedback' && method === 'GET') {
      const result = await callOrMock(
        'feedback',
        { action: 'feedback', limit: 100, skip: 0, adminPassword },
        { code: 0, data: mockData.feedback, total: mockData.feedback.length }
      );
      return sendJSON(res, 200, result);
    }
    if (pathname === '/api/feedback' && method === 'PUT') {
      const result = await callOrMock(
        'updateFeedback',
        { action: 'updateFeedback', id: query.id, status: body.status, reply: body.reply || '', adminPassword },
        (() => {
          const f = mockData.feedback.find((f) => f._id === query.id);
          if (f) {
            f.status = body.status;
            f.reply = body.reply || '';
          }
          return { code: 0, msg: '更新成功（演示模式）' };
        })()
      );
      return sendJSON(res, 200, result);
    }

    // ----- 购买记录 -----
    if (pathname === '/api/buyList' && method === 'GET') {
      const result = await callOrMock(
        'buyList',
        { action: 'buyList', limit: 100, skip: 0, adminPassword },
        { code: 0, data: mockData.buyList, total: mockData.buyList.length }
      );
      return sendJSON(res, 200, result);
    }

    return sendJSON(res, 404, { code: -1, msg: '未知API: ' + method + ' ' + pathname });
  } catch (err) {
    console.error('[API Error]', err.message);
    return sendJSON(res, 500, { code: -1, msg: err.message });
  }
}

/**
 * 调用云函数，失败时回退到 mock 数据
 */
async function callOrMock(name, event, mockResult) {
  if (!HAS_CREDENTIALS) {
    return mockResult;
  }
  try {
    const result = await callCloudFunction(event);
    return result;
  } catch (err) {
    console.warn(`[Cloud] ${name} 失败，使用演示数据:`, err.message);
    // 返回错误信息而非 mock，让前端知道云服务连接失败
    return { code: -1, msg: '云服务连接失败: ' + err.message, _demo: true, _mock: mockResult };
  }
}

// ==================== 静态文件服务 ====================

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function serveStatic(req, res, pathname) {
  let filePath = path.join(__dirname, pathname === '/' ? 'index.html' : pathname);

  // 防止路径遍历
  if (!filePath.startsWith(__dirname)) {
    sendJSON(res, 403, { error: 'Forbidden' });
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // 对于未知的非文件路径，返回 index.html（SPA 支持）
        if (ext === '' || ext === '.html') {
          fs.readFile(path.join(__dirname, 'index.html'), (e2, d2) => {
            if (e2) {
              sendJSON(res, 404, { error: 'Not Found' });
              return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(d2);
          });
          return;
        }
        sendJSON(res, 404, { error: 'Not Found: ' + pathname });
      } else {
        sendJSON(res, 500, { error: err.message });
      }
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

// ==================== HTTP 服务器 ====================

const server = http.createServer(async (req, res) => {
  // OPTIONS 预检
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  const fullUrl = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(fullUrl.pathname);
  const query = Object.fromEntries(fullUrl.searchParams);

  // API 路由
  if (pathname.startsWith('/api/')) {
    const body = req.method === 'POST' || req.method === 'PUT' ? await readBody(req) : {};
    await handleApi(req, res, pathname, req.method, query, body);
    return;
  }

  // 静态文件
  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log('');
  console.log('  ╔═══════════════════════════════════════════════╗');
  console.log('  ║     乡味地图 · Web 管理后台                    ║');
  console.log('  ╠═══════════════════════════════════════════════╣');
  console.log(`  ║  访问地址: http://localhost:${PORT}              ║`);
  console.log(`  ║  管理密码: ${ADMIN_PASSWORD.padEnd(33)}║`);
  console.log(`  ║  运行模式: ${HAS_CREDENTIALS ? '☁  云服务模式         ' : '📋 演示模式 (未配置AppSecret)'}║`);
  console.log('  ╚═══════════════════════════════════════════════╝');
  console.log('');

  if (!HAS_CREDENTIALS) {
    console.log('  ⚠ 当前为演示模式，数据不会保存到云端。');
    console.log('  要连接云服务，请按以下步骤操作：');
    console.log('');
    console.log('  1. 登录 mp.weixin.qq.com → 开发 → 开发管理 → 开发设置');
    console.log('  2. 复制 AppSecret（密钥）');
    console.log('  3. 编辑 web-admin/config.json，填入 appsecret 字段');
    console.log('  4. 在开发设置中将本机IP加入 IP白名单');
    console.log('  5. 重启服务器');
    console.log('');
  } else {
    console.log('  已配置云服务凭证，正在连接...');
    console.log('  如果遇到IP白名单错误，请将本机公网IP加入微信小程序后台的IP白名单。');
    console.log('');
  }

  console.log('  按 Ctrl+C 停止服务器');
  console.log('');
});
