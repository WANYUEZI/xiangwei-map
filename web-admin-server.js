/**
 * web-admin-server.js (启动入口)
 * 乡味地图 - Web 管理后台启动脚本
 *
 * 直接运行新版服务器（位于 web-admin/server.js）
 * 用法: node web-admin-server.js
 */

process.chdir(__dirname);
require('./web-admin/server.js');
