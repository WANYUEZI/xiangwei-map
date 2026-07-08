// cloudfunctions/adminManage/index.js
// 管理员特权操作云函数 — 查阅全量数据 / 删除评价 / 管理预约 / 处理反馈
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

const ADMIN_PASSWORD = 'admin888';

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  if (!event.adminPassword || event.adminPassword !== ADMIN_PASSWORD) {
    return { code: -1, data: null, msg: '无管理员权限' };
  }

  const { action } = event;

  try {
    switch (action) {

      case 'get_stats':
        const [revCnt, bookCnt, feedCnt, buyCnt] = await Promise.all([
          db.collection('reviews').count(),
          db.collection('bookings').count(),
          db.collection('feedback').count(),
          db.collection('buy_list').count()
        ]);
        return {
          code: 0,
          data: {
            reviews: revCnt.total,
            bookings: bookCnt.total,
            feedback: feedCnt.total,
            buyList: buyCnt.total
          }
        };

      case 'get_all_reviews':
        const reviews = await db.collection('reviews')
          .orderBy('createTime', 'desc')
          .limit(event.limit || 100)
          .get();
        return { code: 0, data: reviews.data };

      case 'get_all_bookings':
        const bookings = await db.collection('bookings')
          .orderBy('createTime', 'desc')
          .limit(event.limit || 100)
          .get();
        return { code: 0, data: bookings.data };

      case 'get_all_feedback':
        const feedbacks = await db.collection('feedback')
          .orderBy('createTime', 'desc')
          .limit(event.limit || 100)
          .get();
        return { code: 0, data: feedbacks.data };

      case 'delete_review':
        if (!event.reviewId) {
          return { code: -1, data: null, msg: '缺少 reviewId' };
        }
        await db.collection('reviews').doc(event.reviewId).remove();
        return { code: 0, data: null, msg: '评价已删除' };

      case 'update_booking':
        if (!event.bookingId || !event.bookingStatus) {
          return { code: -1, data: null, msg: '缺少 bookingId 或 bookingStatus' };
        }
        await db.collection('bookings').doc(event.bookingId).update({
          data: { status: event.bookingStatus }
        });
        return { code: 0, data: null, msg: '预约状态已更新' };

      case 'update_feedback':
        if (!event.feedbackId || !event.feedbackStatus) {
          return { code: -1, data: null, msg: '缺少 feedbackId 或 feedbackStatus' };
        }
        await db.collection('feedback').doc(event.feedbackId).update({
          data: { status: event.feedbackStatus }
        });
        return { code: 0, data: null, msg: '反馈状态已更新' };

      default:
        return { code: -1, data: null, msg: '未知操作: ' + action };
    }
  } catch (err) {
    console.error('[adminManage] 操作失败:', action, err);
    return { code: -1, data: null, msg: '操作失败: ' + err.message };
  }
};
