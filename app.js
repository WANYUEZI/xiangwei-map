// app.js — 云开发初始化
const { CLOUD_ENV_ID } = require('./utils/app-config.js');

App({
  onLaunch() {
    console.log('小程序启动 — 初始化云开发');

    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }

    wx.cloud.init({
      // 环境 ID 统一定义在 utils/app-config.js，这里不再重复写死
      env: CLOUD_ENV_ID,
      traceUser: true
    });

    console.log('云开发初始化完成');
  },

  globalData: {
    userInfo: null,
    openid: null
  }
});
