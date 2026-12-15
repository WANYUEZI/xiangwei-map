// utils/admin-config.js
// 管理员默认账号与默认密码的集中配置。
//
// 说明：
// 1. 小程序客户端无法读取环境变量，这里的默认值仅作为「云函数不可用时的降级校验」。
// 2. 真正的管理员校验在云函数中完成（cloudfunctions/adminManage），
//    云函数支持通过环境变量 ADMIN_PASSWORD 覆盖默认密码。
// 3. 正式部署前请务必修改默认密码，或直接在云开发控制台为云函数配置 ADMIN_PASSWORD。

const ADMIN_ACCOUNT = 'admin';
const ADMIN_PASSWORD = 'admin888';

module.exports = {
  ADMIN_ACCOUNT,
  ADMIN_PASSWORD
};
