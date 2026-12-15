// 微信云开发服务端 API 工具脚本
// 用于：1) 获取 access_token  2) 配置云函数 HTTP 触发  3) 上传静态托管文件
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// 凭证从环境变量读取，避免把密钥写进代码库
// 使用前在终端设置：WX_APPID / WX_APP_SECRET / WX_ENV_ID
const APPID = process.env.WX_APPID || '';
const APP_SECRET = process.env.WX_APP_SECRET || '';
const ENV_ID = process.env.WX_ENV_ID || '';

if (!APPID || !APP_SECRET) {
  console.warn('[提示] 未检测到 WX_APPID / WX_APP_SECRET 环境变量，需要调用微信接口的功能将不可用。');
}

// ==================== HTTP 请求工具 ====================
function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.request(
      url,
      {
        method: options.method || 'GET',
        headers: options.headers || {}
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve({ statusCode: res.statusCode, headers: res.headers, json, raw: data });
          } catch (e) {
            resolve({ statusCode: res.statusCode, headers: res.headers, json: null, raw: data });
          }
        });
      }
    );
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

function postJSON(url, jsonData) {
  const body = JSON.stringify(jsonData);
  return request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  });
}

// ==================== Step 1: 获取 access_token ====================
async function getAccessToken() {
  console.log('=== Step 1: 获取 access_token ===');
  const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${APPID}&secret=${APP_SECRET}`;
  const res = await request(url);
  console.log('Response:', JSON.stringify(res.json, null, 2));

  if (res.json && res.json.access_token) {
    console.log('✅ access_token 获取成功');
    return res.json.access_token;
  } else {
    console.error('❌ 获取 access_token 失败:', res.json);
    return null;
  }
}

// ==================== Step 2: 查询云函数信息 ====================
async function getCloudFunction(accessToken, funcName) {
  console.log(`\n=== 查询云函数: ${funcName} ===`);
  const url = `https://api.weixin.qq.com/tcb/getfunction?access_token=${accessToken}`;
  const res = await postJSON(url, { env: ENV_ID, function_name: funcName });
  console.log('Response:', JSON.stringify(res.json, null, 2));
  return res.json;
}

// ==================== Step 3: 尝试创建 HTTP 触发器 ====================
async function createHTTPTrigger(accessToken, funcName) {
  console.log(`\n=== 尝试为 ${funcName} 创建 HTTP 触发器 ===`);

  // 方法1: 尝试 createtrigger API
  const url = `https://api.weixin.qq.com/tcb/createtrigger?access_token=${accessToken}`;
  const triggerConfig = {
    env: ENV_ID,
    function_name: funcName,
    trigger: {
      name: 'http-trigger',
      type: 'http',
      config: {
        path: '/' + funcName,
        method: ['GET', 'POST', 'OPTIONS']
      }
    }
  };

  console.log('请求参数:', JSON.stringify(triggerConfig, null, 2));
  const res = await postJSON(url, triggerConfig);
  console.log('Response:', JSON.stringify(res.json, null, 2));
  return res.json;
}

// ==================== Step 4: 尝试获取云函数触发器列表 ====================
async function listTriggers(accessToken, funcName) {
  console.log(`\n=== 查询 ${funcName} 的触发器列表 ===`);
  const url = `https://api.weixin.qq.com/tcb/listtriggers?access_token=${accessToken}`;
  const res = await postJSON(url, { env: ENV_ID, function_name: funcName });
  console.log('Response:', JSON.stringify(res.json, null, 2));
  return res.json;
}

// ==================== 主流程 ====================
async function main() {
  // 1. 获取 access_token
  const token = await getAccessToken();
  if (!token) {
    console.error('无法继续，access_token 获取失败');
    process.exit(1);
  }

  // 2. 查询 adminWeb 云函数信息
  await getCloudFunction(token, 'adminWeb');

  // 3. 查询现有触发器
  await listTriggers(token, 'adminWeb');

  // 4. 尝试创建 HTTP 触发器
  await createHTTPTrigger(token, 'adminWeb');

  // 5. 再次查询触发器确认
  console.log('\n=== 再次查询触发器确认 ===');
  await listTriggers(token, 'adminWeb');
}

main().catch((err) => {
  console.error('执行出错:', err);
  process.exit(1);
});
