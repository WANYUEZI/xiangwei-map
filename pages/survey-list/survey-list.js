// pages/survey-list/survey-list.js
const db = require('../../utils/cloud-db.js');

Page({
  data: {
    list: [],
    loading: true,
    answeredIds: [], // 已填写的问卷ID
    isLoggedIn: false,
    userInfo: null
  },

  onShow() {
    this.checkLogin();
    if (this.data.isLoggedIn) {
      this.loadList();
    }
  },

  checkLogin() {
    const loginState = wx.getStorageSync('loginState');
    if (loginState) {
      this.setData({
        isLoggedIn: true,
        userInfo: {
          nickName: loginState.nickName || '乡味游客',
          avatarUrl: loginState.avatarUrl || ''
        },
        loading: false
      });
    } else {
      this.setData({
        isLoggedIn: false,
        list: [],
        loading: false
      });
    }
  },

  // 跳转到「我的」页面登录
  onLoginTap() {
    wx.switchTab({ url: '/pages/profile/profile' });
  },

  loadList() {
    this.setData({ loading: true });

    // 查询已发布的问卷
    db.query('surveys', {
      where: { status: 'published' },
      orderBy: 'updateTime desc'
    })
      .then((list) => {
        const formatted = (list || []).map((item) => ({
          ...item,
          questionCount: (item.questions || []).length,
          updateTimeStr: this.formatDate(item.updateTime)
        }));
        this.setData({ list: formatted, loading: false });
        this.checkAnswered(formatted);
      })
      .catch((err) => {
        console.error('[survey-list] 加载失败:', err);
        this.setData({ loading: false });
        wx.showToast({ title: '加载失败', icon: 'none' });
      });
  },

  checkAnswered(list) {
    // 查询当前用户已提交的回答
    db.query('survey_responses', {
      field: { surveyId: true }
    })
      .then((responses) => {
        const answeredIds = (responses || []).map((r) => r.surveyId);
        this.setData({ answeredIds });
      })
      .catch(() => {});
  },

  formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => n.toString().padStart(2, '0');
    return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  onSurveyTap(e) {
    const id = e.currentTarget.dataset.id;
    const answered = this.data.answeredIds.indexOf(id) >= 0;
    if (answered) {
      wx.showModal({
        title: '已填写',
        content: '您已填写过此问卷，确定重新填写吗？',
        success: (res) => {
          if (res.confirm) {
            wx.navigateTo({ url: `/pages/survey-answer/survey-answer?id=${id}` });
          }
        }
      });
    } else {
      wx.navigateTo({ url: `/pages/survey-answer/survey-answer?id=${id}` });
    }
  }
});
