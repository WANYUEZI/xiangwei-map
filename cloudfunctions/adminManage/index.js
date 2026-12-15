// cloudfunctions/adminManage/index.js
// 管理员特权操作云函数 — 查阅全量数据 / 删除评价 / 管理预约 / 处理反馈
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// 管理员默认密码：优先读取云函数环境变量 ADMIN_PASSWORD，未配置时使用默认值
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin888';

// 检查管理员密码（支持超级管理员 + 数据库管理员）
async function isValidAdmin(password) {
  if (!password) return false;
  if (password === ADMIN_PASSWORD) return true;
  try {
    const res = await db
      .collection('admins')
      .where({
        password: password,
        status: 'active'
      })
      .count();
    return res.total > 0;
  } catch (e) {
    return false;
  }
}

// 管理员登录（数据库验证）
async function adminLogin(username, password) {
  if (!username || !password) {
    return { code: -1, msg: '请输入账号和密码' };
  }
  // 超级管理员
  if (username === 'admin' && password === ADMIN_PASSWORD) {
    return {
      code: 0,
      data: {
        username: 'admin',
        nickName: '超级管理员',
        password: password,
        role: 'super',
        isAdmin: true
      },
      msg: '登录成功'
    };
  }
  // 数据库查询
  try {
    const res = await db
      .collection('admins')
      .where({
        username: username,
        password: password,
        status: 'active'
      })
      .get();
    if (res.data.length > 0) {
      const admin = res.data[0];
      return {
        code: 0,
        data: {
          _id: admin._id,
          username: admin.username,
          nickName: admin.nickName || admin.username,
          password: admin.password,
          role: admin.role || 'admin',
          isAdmin: true
        },
        msg: '登录成功'
      };
    }
    return { code: -1, msg: '账号或密码错误' };
  } catch (e) {
    return { code: -1, msg: '登录失败: ' + e.message };
  }
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  // adminLogin 不需要预先鉴权
  if (event.action === 'adminLogin') {
    return await adminLogin(event.username, event.password);
  }

  if (!(await isValidAdmin(event.adminPassword))) {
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
        const reviews = await db
          .collection('reviews')
          .orderBy('createTime', 'desc')
          .limit(event.limit || 100)
          .get();
        return { code: 0, data: reviews.data };

      case 'get_all_bookings':
        const bookings = await db
          .collection('bookings')
          .orderBy('createTime', 'desc')
          .limit(event.limit || 100)
          .get();
        return { code: 0, data: bookings.data };

      case 'get_all_feedback':
        const feedbacks = await db
          .collection('feedback')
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
        await db
          .collection('bookings')
          .doc(event.bookingId)
          .update({
            data: { status: event.bookingStatus }
          });
        return { code: 0, data: null, msg: '预约状态已更新' };

      case 'update_feedback':
        if (!event.feedbackId || !event.feedbackStatus) {
          return { code: -1, data: null, msg: '缺少 feedbackId 或 feedbackStatus' };
        }
        await db
          .collection('feedback')
          .doc(event.feedbackId)
          .update({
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
