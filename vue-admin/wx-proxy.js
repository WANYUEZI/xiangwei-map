/**
 * 微信云函数代理 — Vite 中间件插件
 *
 * 原理：浏览器 → Vite 服务器(/api) → 微信官方API → 云函数
 * 服务器端请求不受 CORS、安全域名限制，无需任何控制台配置。
 *
 * 只需一个 AppSecret（从 mp.weixin.qq.com 获取）
 */
import https from 'https';

// ====== 配置 ======
// 默认值与小程序端保持一致（见 utils/app-config.js），
// 如需指向其他环境，在 vue-admin/.env.local 中设置 WX_APPID / WX_ENV_ID / WX_APP_SECRET 覆盖
const DEFAULT_APPID = 'wx30f8f01092217324';
const DEFAULT_ENV_ID = 'cloud1-d3gykjonf1d880e6e';

let APPID = DEFAULT_APPID;
// AppSecret 从环境变量读取（vite.config.js 中通过 loadEnv 加载）
// 获取方式：mp.weixin.qq.com → 开发管理 → 开发设置 → AppSecret
let APP_SECRET = '';
let ENV_ID = DEFAULT_ENV_ID;
const FUNCTION_NAME = 'adminWeb';

// ====== Access Token 缓存 ======
let cachedToken = null;
let tokenExpireAt = 0;

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error('JSON解析失败: ' + data.substring(0, 200)));
          }
        });
      })
      .on('error', reject);
  });
}

function httpsPost(url, body) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const postData = JSON.stringify(body);
    const options = {
      hostname: urlObj.hostname,
      path: urlObj.pathname + urlObj.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error('JSON解析失败: ' + data.substring(0, 200)));
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function getAccessToken() {
  // 使用缓存的 token（提前 5 分钟过期）
  if (cachedToken && Date.now() < tokenExpireAt - 300000) {
    return cachedToken;
  }

  if (!APP_SECRET) {
    throw new Error('未配置 AppSecret。请在 vue-admin/.env.local 中设置 WX_APP_SECRET=你的密钥');
  }

  const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${APPID}&secret=${APP_SECRET}`;
  const res = await httpsGet(url);

  if (res.errcode) {
    throw new Error(`获取access_token失败[${res.errcode}]: ${res.errmsg}`);
  }

  cachedToken = res.access_token;
  tokenExpireAt = Date.now() + (res.expires_in || 7200) * 1000;
  console.log('[WX代理] access_token 已刷新，有效期', res.expires_in, '秒');
  return cachedToken;
}

// 读取请求体
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(new Error('请求体JSON解析失败'));
      }
    });
    req.on('error', reject);
  });
}

export function wxProxyPlugin(env = {}) {
  // 从 Vite 加载的环境变量中读取配置，未配置时回退到默认值
  APP_SECRET = env.WX_APP_SECRET || process.env.WX_APP_SECRET || '';
  APPID = env.WX_APPID || process.env.WX_APPID || DEFAULT_APPID;
  ENV_ID = env.WX_ENV_ID || process.env.WX_ENV_ID || DEFAULT_ENV_ID;

  return {
    name: 'wx-cloud-proxy',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res) => {
        // 设置 CORS（虽然同源不需要，但以防万一）
        res.setHeader('Content-Type', 'application/json');

        // 健康检查
        if (req.url === '/health' || req.url === '/api/health') {
          res.statusCode = 200;
          res.end(
            JSON.stringify({
              status: 'ok',
              hasSecret: !!APP_SECRET,
              appid: APPID,
              env: ENV_ID
            })
          );
          return;
        }

        // 只处理 POST
        if (req.method !== 'POST') {
          res.statusCode = 200;
          res.end(JSON.stringify({ code: -1, msg: '请使用 POST 请求' }));
          return;
        }

        try {
          // 1. 读取前端发来的参数
          const params = await readBody(req);

          // 2. 获取微信 access_token
          const token = await getAccessToken();

          // 3. 调用云函数
          const apiUrl = `https://api.weixin.qq.com/tcb/invokecloudfunction?access_token=${token}&env=${ENV_ID}&name=${FUNCTION_NAME}`;
          const result = await httpsPost(apiUrl, params);

          // 4. 返回结果
          // 微信 API 返回格式: { errcode: 0, errmsg: "ok", resp_data: "{云函数返回的JSON字符串}" }
          if (result.errcode && result.errcode !== 0) {
            console.error('[WX代理] 云函数调用失败:', result);
            res.statusCode = 200;
            res.end(
              JSON.stringify({
                code: -1,
                msg: `微信API错误[${result.errcode}]: ${result.errmsg}`
              })
            );
            return;
          }

          // 解析 resp_data（云函数返回的内容）
          let cloudResult;
          if (result.resp_data) {
            try {
              cloudResult = JSON.parse(result.resp_data);
            } catch (e) {
              cloudResult = { code: -1, msg: '云函数返回解析失败', raw: result.resp_data };
            }
          } else {
            cloudResult = result;
          }

          res.statusCode = 200;
          res.end(JSON.stringify(cloudResult));
        } catch (err) {
          console.error('[WX代理] 请求处理失败:', err.message);
          res.statusCode = 200;
          res.end(
            JSON.stringify({
              code: -1,
              msg: err.message
            })
          );
        }
      });
    }
  };
}
