var db = require('../../utils/cloud-db.js');

function getAdminPassword() {
  var loginState = wx.getStorageSync('loginState');
  return (loginState && loginState.adminPassword) ? loginState.adminPassword : 'admin888';
}

Page({
  data: {
    stats: {
      bookings: 0, reviews: 0, feedback: 0, buyList: 0,
      surveys: 0, surveyResponses: 0,
      shops: 0, products: 0, facilities: 0, activities: 0, murals: 0
    },
    newCounts: { bookings: 0, reviews: 0, feedback: 0 },
    loading: true,
    refreshTime: ''
  },

  onShow: function () {
    this.loadStats();
  },

  loadStats: function () {
    this.setData({ loading: true });
    var that = this;
    var password = getAdminPassword();

    // 使用 adminWeb 的 stats 获取全量统计
    wx.cloud.callFunction({
      name: 'adminWeb',
      data: { action: 'stats', adminPassword: password },
      success: function (res) {
        if (res.result && res.result.code === 0 && res.result.data) {
          var d = res.result.data;
          var stats = {
            bookings: (d.dataStats && d.dataStats.bookings) || 0,
            reviews: (d.dataStats && d.dataStats.reviews) || 0,
            feedback: (d.dataStats && d.dataStats.feedback) || 0,
            buyList: (d.dataStats && d.dataStats.buyList) || 0,
            surveys: (d.dataStats && d.dataStats.surveys) || 0,
            surveyResponses: (d.dataStats && d.dataStats.surveyResponses) || 0,
            shops: (d.contentStats && d.contentStats.shops) || 0,
            products: (d.contentStats && d.contentStats.products) || 0,
            facilities: (d.contentStats && d.contentStats.facilities) || 0,
            activities: (d.contentStats && d.contentStats.activities) || 0,
            murals: (d.contentStats && d.contentStats.murals) || 0
          };
          var newCounts = {
            bookings: that._countNew('admin_read_bookings', stats.bookings),
            reviews: that._countNew('admin_read_reviews', stats.reviews),
            feedback: that._countNew('admin_read_feedback', stats.feedback)
          };
          that.setData({
            stats: stats,
            newCounts: newCounts,
            loading: false,
            refreshTime: that._now()
          });
        } else {
          that.setData({ loading: false });
        }
      },
      fail: function () {
        // 降级到 adminManage
        that._fallbackStats();
      }
    });

    that._fetchNewCounts();
  },

  _fallbackStats: function () {
    var that = this;
    var password = getAdminPassword();
    db.callFunc('adminManage', { adminPassword: password, action: 'get_stats' })
      .then(function (stats) {
        stats = stats || { bookings: 0, reviews: 0, feedback: 0 };
        that.setData({
          stats: Object.assign(that.data.stats, stats),
          loading: false,
          refreshTime: that._now()
        });
      })
      .catch(function () {
        that.setData({ loading: false });
      });
  },

  _fetchNewCounts: function () {
    var that = this;
    var password = getAdminPassword();
    var keys = [
      { storage: 'admin_read_bookings', action: 'get_all_bookings' },
      { storage: 'admin_read_reviews', action: 'get_all_reviews' },
      { storage: 'admin_read_feedback', action: 'get_all_feedback' }
    ];

    keys.forEach(function (k) {
      db.callFunc('adminManage', { adminPassword: password, action: k.action }).then(function (list) {
        list = list || [];
        var readTime = wx.getStorageSync(k.storage) || 0;
        var count = 0;
        list.forEach(function (item) {
          var t = item.createTime ? new Date(item.createTime).getTime() : 0;
          if (t > readTime) count++;
        });
        var nc = that.data.newCounts;
        if (k.action === 'get_all_bookings') nc.bookings = count;
        if (k.action === 'get_all_reviews') nc.reviews = count;
        if (k.action === 'get_all_feedback') nc.feedback = count;
        that.setData({ newCounts: nc });
      });
    });
  },

  _countNew: function (storageKey, total) {
    var readTime = wx.getStorageSync(storageKey);
    if (!readTime) return total;
    return 0;
  },

  _now: function () {
    var d = new Date();
    return [d.getHours(), d.getMinutes()].map(function (x) {
      return (x < 10 ? '0' : '') + x;
    }).join(':');
  },

  // ========== 跳转 ==========

  goBookings: function () {
    wx.navigateTo({ url: '/pages/admin-bookings/admin-bookings' });
  },
  goReviews: function () {
    wx.navigateTo({ url: '/pages/admin-reviews/admin-reviews' });
  },
  goFeedback: function () {
    wx.navigateTo({ url: '/pages/admin-feedback/admin-feedback' });
  },
  goSurveys: function () {
    wx.navigateTo({ url: '/pages/survey-manage/survey-manage' });
  },
  goContent: function (e) {
    var type = e.currentTarget.dataset.type;
    wx.navigateTo({ url: '/pages/admin-content/admin-content?type=' + type });
  },
  goAccounts: function () {
    wx.navigateTo({ url: '/pages/admin-accounts/admin-accounts' });
  },

  onRefresh: function () {
    this.loadStats();
    wx.showToast({ title: '已刷新', icon: 'none', duration: 800 });
  }
});
