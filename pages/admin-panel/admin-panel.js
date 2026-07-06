var db = require('../../utils/cloud-db.js');
var ADMIN = 'admin888';

Page({
  data: {
    stats: { bookings: 0, reviews: 0, feedback: 0 },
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

    db.callFunc('adminManage', { adminPassword: ADMIN, action: 'get_stats' })
      .then(function (stats) {
        stats = stats || { bookings: 0, reviews: 0, feedback: 0 };
        // 计算各分类新消息数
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

    // 并行拉取各列表以精确计算新消息数
    that._fetchNewCounts();
  },

  _fetchNewCounts: function () {
    var that = this;
    var keys = [
      { storage: 'admin_read_bookings', action: 'get_all_bookings' },
      { storage: 'admin_read_reviews', action: 'get_all_reviews' },
      { storage: 'admin_read_feedback', action: 'get_all_feedback' }
    ];

    keys.forEach(function (k) {
      db.callFunc('adminManage', { adminPassword: ADMIN, action: k.action }).then(function (list) {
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
    // 简易估算：如果从未读过，全部算新；否则留到精确拉取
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

  goBookings: function () {
    wx.navigateTo({ url: '/pages/admin-bookings/admin-bookings' });
  },

  goReviews: function () {
    wx.navigateTo({ url: '/pages/admin-reviews/admin-reviews' });
  },

  goFeedback: function () {
    wx.navigateTo({ url: '/pages/admin-feedback/admin-feedback' });
  },

  onRefresh: function () {
    this.loadStats();
    wx.showToast({ title: '已刷新', icon: 'none', duration: 800 });
  }
});
