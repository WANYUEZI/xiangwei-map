// pages/survey-manage/survey-manage.js
const db = require('../../utils/cloud-db.js');
const adminConfig = require('../../utils/admin-config.js');

// 从本地登录态取管理员密码（与 admin-panel / admin-reviews 一致）
function getAdminPassword() {
  try {
    const loginState = wx.getStorageSync('loginState');
    return loginState && loginState.adminPassword ? loginState.adminPassword : adminConfig.ADMIN_PASSWORD;
  } catch (e) {
    return adminConfig.ADMIN_PASSWORD;
  }
}

Page({
  data: {
    list: [],
    loading: true,
    responseCounts: {} // { surveyId: count }
  },

  onShow() {
    this.loadList();
  },

  loadList() {
    this.setData({ loading: true });
    db.query('surveys', {
      orderBy: 'createTime desc'
    })
      .then((list) => {
        const formatted = (list || []).map((item) => ({
          ...item,
          createTimeStr: this.formatDate(item.createTime),
          statusLabel: this.statusLabel(item.status),
          questionCount: (item.questions || []).length
        }));
        this.setData({ list: formatted, loading: false });
        this.loadResponseCounts(formatted);
      })
      .catch((err) => {
        console.error('[survey-manage] 加载失败:', err);
        this.setData({ loading: false });
        wx.showToast({ title: '加载失败', icon: 'none' });
      });
  },

  loadResponseCounts(list) {
    const counts = {};
    let pending = list.length;
    if (pending === 0) return;
    list.forEach((item) => {
      db.count('survey_responses', { surveyId: item._id })
        .then((n) => {
          counts[item._id] = n;
          if (--pending === 0) {
            this.setData({ responseCounts: counts });
          }
        })
        .catch(() => {
          counts[item._id] = 0;
          if (--pending === 0) {
            this.setData({ responseCounts: counts });
          }
        });
    });
  },

  statusLabel(status) {
    const map = { draft: '草稿', published: '已发布', closed: '已关闭' };
    return map[status] || '草稿';
  },

  formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  onAddTap() {
    wx.navigateTo({ url: '/pages/survey-edit/survey-edit' });
  },

  onEditTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/survey-edit/survey-edit?id=${id}` });
  },

  onStatsTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/survey-stats/survey-stats?id=${id}` });
  },

  onToggleStatus(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.list.find((i) => i._id === id);
    if (!item) return;
    const nextStatus = item.status === 'published' ? 'closed' : item.status === 'closed' ? 'published' : 'published';
    const label = nextStatus === 'published' ? '发布' : '关闭';
    wx.showModal({
      title: `确认${label}`,
      content: `${label}「${item.title}」？`,
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });
          // 走 adminWeb 云函数（管理端身份），不受 _openid 限制
          db.callFunc('adminWeb', {
            action: 'surveyToggle',
            adminPassword: getAdminPassword(),
            id: id,
            status: nextStatus
          })
            .then(() => {
              wx.hideLoading();
              wx.showToast({ title: `已${label}`, icon: 'success' });
              this.loadList();
            })
            .catch((err) => {
              wx.hideLoading();
              console.error('[survey-manage] 更新状态失败:', err);
              wx.showToast({ title: '操作失败', icon: 'none' });
            });
        }
      }
    });
  },

  onDeleteTap(e) {
    const id = e.currentTarget.dataset.id;
    const title = e.currentTarget.dataset.title;
    wx.showModal({
      title: '确认删除',
      content: `删除「${title}」？已收集的回答也会一并删除。`,
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          // 走 adminWeb 云函数（管理端身份），可删除任意 _openid 的问卷
          db.callFunc('adminWeb', {
            action: 'surveyDelete',
            adminPassword: getAdminPassword(),
            id: id
          })
            .then(() => {
              wx.hideLoading();
              wx.showToast({ title: '已删除', icon: 'success' });
              this.loadList();
            })
            .catch((err) => {
              wx.hideLoading();
              console.error('[survey-manage] 删除失败:', err);
              wx.showToast({ title: '删除失败', icon: 'none' });
            });
        }
      }
    });
  }
});
