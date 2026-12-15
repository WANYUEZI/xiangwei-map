// utils/app-config.js
// 小程序全局身份配置 —— 全项目（小程序端）唯一的 AppID / 云环境 ID 定义处。
//
// 改动这里之前，请同步检查以下位置，避免环境不一致：
//   - project.config.json      → appid（开发者工具读取，JSON 无法引用，需手工保持一致）
//   - cloudfunctions/*         → 云函数运行在自己被部署的环境里，一般不写死环境 ID
//   - web-admin/config.json    → 本地 Node 后台配置（已被 .gitignore 忽略）
//   - vue-admin/.env.local     → 前端后台配置（已被 .gitignore 忽略）

const APPID = 'wx30f8f01092217324';
const CLOUD_ENV_ID = 'cloud1-d3gykjonf1d880e6e';

module.exports = {
  APPID,
  CLOUD_ENV_ID
};
