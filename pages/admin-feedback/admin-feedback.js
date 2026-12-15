var db = require('../../utils/cloud-db.js');
var adminConfig = require('../../utils/admin-config.js');

var ADMIN = adminConfig.ADMIN_PASSWORD;
var STORAGE_KEY = 'admin_read_feedback';

Page({
  data: {
    list: [],
    loading: true,
    filter: 'all'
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
    db.callFunc('adminManage', { adminPassword: ADMIN, action: 'get_all_feedback' })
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

  onFilterTap: function (e) {
    this.setData({ filter: e.currentTarget.dataset.filter });
  },

  onToggle: function (e) {
    var id = e.currentTarget.dataset.id;
    var cur = e.currentTarget.dataset.status;
    var next = cur === '已处理' ? '未处理' : '已处理';
    var that = this;
    db.callFunc('adminManage', {
      adminPassword: ADMIN,
      action: 'update_feedback',
      feedbackId: id,
      feedbackStatus: next
    }).then(function () {
      wx.showToast({ title: '已标记', icon: 'success' });
      that.loadData();
    });
  }
});
