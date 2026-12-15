var db = require('../../utils/cloud-db.js');
var adminConfig = require('../../utils/admin-config.js');

var ADMIN = adminConfig.ADMIN_PASSWORD;
var STORAGE_KEY = 'admin_read_reviews';

Page({
  data: {
    list: [],
    loading: true
  },

  onLoad: function () {
    this.loadData();
  },

  onShow: function () {
    wx.setStorageSync(STORAGE_KEY, Date.now());
  },

  loadData: function () {
    this.setData({ loading: true });
    var that = this;
    db.callFunc('adminManage', { adminPassword: ADMIN, action: 'get_all_reviews' })
      .then(function (list) {
        list = list || [];
        var readTime = wx.getStorageSync(STORAGE_KEY) || 0;
        list.forEach(function (item) {
          var t = item.createTime ? new Date(item.createTime).getTime() : 0;
          item._isNew = t > readTime;
        });
        that.setData({ list: list, loading: false });
      })
      .catch(function () {
        wx.showToast({ title: '加载失败', icon: 'none' });
        that.setData({ loading: false });
      });
  },

  onDelete: function (e) {
    var id = e.currentTarget.dataset.id;
    var that = this;
    wx.showModal({
      title: '删除评价',
      content: '确定删除？不可恢复。',
      success: function (r) {
        if (!r.confirm) return;
        db.callFunc('adminManage', { adminPassword: ADMIN, action: 'delete_review', reviewId: id }).then(function () {
          wx.showToast({ title: '已删除', icon: 'success' });
          that.loadData();
        });
      }
    });
  },

  onRefresh: function () {
    this.loadData();
  }
});
