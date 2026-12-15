/**
 * API 封装 — Vite 代理模式
 *
 * 浏览器 → Vite 服务器(/api) → 微信官方API → 云函数
 * 服务器端代理，不需要 CloudBase SDK、安全域名、匿名登录、HTTP 触发。
 *
 * 唯一前提：在 vue-admin/.env.local 中配置 WX_APP_SECRET
 */

// 管理密码：优先取构建环境变量 VITE_ADMIN_PW，未配置时使用默认值
const ADMIN_PW = import.meta.env.VITE_ADMIN_PW || 'admin888';
const API_URL = '/api'; // 同源请求，Vite 服务器代理

/**
 * 初始化连接 — 测试代理是否能连通云函数
 */
export async function initCloudBase() {
  const diag = {
    sdkLoaded: true,
    initOk: true,
    anonLogin: true,
    callFunctionOk: false,
    errors: []
  };

  try {
    const res = await callAPI({ action: 'ping' });
    if (res && res.code === 0) {
      diag.callFunctionOk = true;
    } else {
      diag.errors.push('云函数返回异常: ' + JSON.stringify(res));
    }
  } catch (e) {
    diag.callFunctionOk = false;
    diag.errors.push(e.message);
  }

  return {
    success: diag.callFunctionOk,
    diag,
    loginMode: 'proxy'
  };
}

/**
 * 调用 adminWeb 云函数（通过 Vite 代理）
 */
export async function callAPI(params) {
  const payload = { ...params, adminPassword: ADMIN_PW };

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  return await response.json();
}

export function getLoginMode() {
  return 'proxy';
}

export function getEnvId() {
  return import.meta.env.VITE_WX_ENV_ID || 'cloud1-d3gykjonf1d880e6e';
}
