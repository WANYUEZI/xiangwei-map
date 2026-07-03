// app.js — 云开发初始化
App({
  onLaunch() {
    console.log('小程序启动 — 初始化云开发');

    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }

    wx.cloud.init({
      // env 说明：
      // 1. 开通云开发后，在云开发控制台可以看到环境 ID
      // 2. 将下面的 'your-env-id' 替换为你的环境 ID
      // 3. 如果只有一个环境，也可以省略 env 参数
      env: 'cloud1-d7gpvtcoj86d9ea28',
      traceUser: true
    });

    console.log('云开发初始化完成');
  },

  globalData: {
    userInfo: null,
    openid: null
  }
});
