// cloudfunctions/getOpenid/index.js
// 获取当前用户的 openid — 最基础的云函数，所有身份识别的起点
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  return {
    code: 0,
    data: wxContext.OPENID,
    msg: 'ok'
  };
};
