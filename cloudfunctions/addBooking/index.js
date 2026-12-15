// cloudfunctions/addBooking/index.js
// 创建预约 — 写操作通过云函数，可做库存校验和防重复
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  // 参数校验
  if (!event.title || !event.phone || !event.contact) {
    return { code: -1, data: null, msg: '缺少必填字段' };
  }

  // 防重复预约（同一用户 + 同一活动 ID）
  if (event.activityId) {
    const existing = await db
      .collection('bookings')
      .where({
        _openid: openid,
        activityId: event.activityId
      })
      .count();

    if (existing.total > 0) {
      return { code: -2, data: null, msg: '您已预约过此活动' };
    }
  }

  // 写入数据库
  const result = await db.collection('bookings').add({
    data: {
      _openid: openid,
      activityId: event.activityId || '',
      title: event.title,
      date: event.date,
      timeSlot: event.timeSlot,
      people: event.people || 1,
      contact: event.contact,
      phone: event.phone,
      note: event.note || '',
      status: '待参加',
      createTime: db.serverDate()
    }
  });

  return {
    code: 0,
    data: { _id: result._id },
    msg: '预约成功'
  };
};
