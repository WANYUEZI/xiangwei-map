// cloudfunctions/submitFeedback/index.js
// 提交意见反馈 — 写操作通过云函数
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  // 参数校验
  if (!event.content) {
    return { code: -1, data: null, msg: '请填写反馈内容' };
  }

  if (event.content.length > 500) {
    return { code: -1, data: null, msg: '反馈内容不能超过500字' };
  }

  // 写入数据库
  const result = await db.collection('feedback').add({
    data: {
      _openid: openid,
      type: event.type || 'suggestion',
      typeLabel: event.typeLabel || '功能建议',
      content: event.content,
      contact: event.contact || '',
      images: event.images || [],
      status: '已提交',
      reply: '',
      createTime: db.serverDate()
    }
  });

  return {
    code: 0,
    data: { _id: result._id },
    msg: '反馈提交成功'
  };
};
