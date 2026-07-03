// cloudfunctions/addReview/index.js
// 添加评价 — 写操作通过云函数，可做内容审核和防刷
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  // 参数校验
  if (!event.target || !event.text) {
    return { code: -1, data: null, msg: '请填写评价目标和内容' };
  }

  if (event.text.length > 500) {
    return { code: -1, data: null, msg: '评价内容不能超过500字' };
  }

  // 写入数据库
  const result = await db.collection('reviews').add({
    data: {
      _openid: openid,
      target: event.target,
      score: event.score || 5,
      text: event.text,
      images: event.images || [],
      likes: 0,
      createTime: db.serverDate()
    }
  });

  return {
    code: 0,
    data: { _id: result._id },
    msg: '评价成功'
  };
};
