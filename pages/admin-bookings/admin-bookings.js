var db = require('../../utils/cloud-db.js');
var adminConfig = require('../../utils/admin-config.js');

var ADMIN = adminConfig.ADMIN_PASSWORD;
var STORAGE_KEY = 'admin_read_bookings';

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
    // 标记已读，清除新消息标记
    wx.setStorageSync(STORAGE_KEY, Date.now());
  },

  loadData: function () {
    this.setData({ loading: true });
    var that = this;
    db.callFunc('adminManage', { adminPassword: ADMIN, action: 'get_all_bookings' })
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

  onStatusTap: function (e) {
    var id = e.currentTarget.dataset.id;
    var that = this;
    wx.showActionSheet({
      itemList: ['标记为已确认', '标记为已取消', '重置为待确认'],
      success: function (res) {
        var statuses = ['已确认', '已取消', '待确认'];
        db.callFunc('adminManage', {
          adminPassword: ADMIN,
          action: 'update_booking',
          bookingId: id,
          bookingStatus: statuses[res.tapIndex]
        }).then(function () {
          wx.showToast({ title: '已更新', icon: 'success' });
          that.loadData();
        });
      }
    });
  },

  onRefresh: function () {
    this.loadData();
  }
});
