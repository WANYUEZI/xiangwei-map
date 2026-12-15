var db = require('../../utils/cloud-db.js');
var adminConfig = require('../../utils/admin-config.js');

function getAdminPassword() {
  var loginState = wx.getStorageSync('loginState');
  return loginState && loginState.adminPassword ? loginState.adminPassword : adminConfig.ADMIN_PASSWORD;
}

// 集合名映射
var COUNT_COLLECTIONS = [
  { key: 'shops', col: 'content_shops' },
  { key: 'products', col: 'content_products' },
  { key: 'facilities', col: 'content_facilities' },
  { key: 'murals', col: 'content_murals' },
  { key: 'routes', col: 'content_routes' },
  { key: 'banners', col: 'content_banners' },
  { key: 'bookings', col: 'bookings' },
  { key: 'reviews', col: 'reviews' },
  { key: 'feedback', col: 'feedback' },
  { key: 'surveys', col: 'surveys' },
  { key: 'surveyResponses', col: 'survey_responses' }
];

Page({
  data: {
    stats: {
      bookings: 0,
      reviews: 0,
      feedback: 0,
      surveys: 0,
      surveyResponses: 0,
      shops: 0,
      products: 0,
      facilities: 0,
      murals: 0,
      routes: 0,
      banners: 0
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

    // 直接用 db.count 查询各集合数量（不依赖云函数，速度更快更可靠）
    Promise.all(
      COUNT_COLLECTIONS.map(function (c) {
        return db.count(c.col);
      })
    )
      .then(function (results) {
        var stats = {};
        COUNT_COLLECTIONS.forEach(function (c, i) {
          stats[c.key] = results[i] || 0;
        });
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
      })
      .catch(function () {
        that.setData({ loading: false });
      });

    // 并行拉取新消息数
    that._fetchNewCounts();
  },

  _fetchNewCounts: function () {
    var that = this;
    var password = getAdminPassword();
    var keys = [
      { storage: 'admin_read_bookings', action: 'get_all_bookings', ncKey: 'bookings' },
      { storage: 'admin_read_reviews', action: 'get_all_reviews', ncKey: 'reviews' },
      { storage: 'admin_read_feedback', action: 'get_all_feedback', ncKey: 'feedback' }
    ];

    keys.forEach(function (k) {
      db.callFunc('adminManage', { adminPassword: password, action: k.action })
        .then(function (list) {
          list = list || [];
          var readTime = wx.getStorageSync(k.storage) || 0;
          var count = 0;
          list.forEach(function (item) {
            var t = item.createTime ? new Date(item.createTime).getTime() : 0;
            if (t > readTime) count++;
          });
          var nc = that.data.newCounts;
          nc[k.ncKey] = count;
          that.setData({ newCounts: nc });
        })
        .catch(function () {
          // 云函数不可用时静默失败，不影响主流程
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
    return [d.getHours(), d.getMinutes()]
      .map(function (x) {
        return (x < 10 ? '0' : '') + x;
      })
      .join(':');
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
  goLiveManage: function () {
    wx.navigateTo({ url: '/pages/live-manage/live-manage' });
  },

  onRefresh: function () {
    this.loadStats();
    wx.showToast({ title: '已刷新', icon: 'none', duration: 800 });
  }
});
