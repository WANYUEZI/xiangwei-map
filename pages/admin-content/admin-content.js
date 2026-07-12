// pages/admin-content/admin-content.js
// 通用内容管理页面 — 通过 type 参数区分内容类型
// 支持：shop/product/facility/mural/activity/banner
var db = require('../../utils/cloud-db.js');

var TYPE_CONFIG = {
  shop: {
    title: '美食探店',
    icon: '🍜',
    collection: 'content_shops',
    fields: [
      { key: 'title', label: '名称', type: 'text', required: true, placeholder: '如：阿婆粿条汤' },
      { key: 'tag', label: '标签', type: 'text', placeholder: '如：老店 32 年' },
      { key: 'distance', label: '距离', type: 'text', placeholder: '如：1.2km' },
      { key: 'score', label: '评分', type: 'text', placeholder: '如：4.8' },
      { key: 'desc', label: '描述', type: 'textarea', placeholder: '简短描述' },
      { key: 'sort', label: '排序', type: 'number', placeholder: '数字越小越靠前' }
    ]
  },
  product: {
    title: '农产品展示',
    icon: '🥬',
    collection: 'content_products',
    fields: [
      { key: 'title', label: '名称', type: 'text', required: true, placeholder: '如：坪埔竹笋' },
      { key: 'label', label: '标签', type: 'text', placeholder: '如：淘宝在售' },
      { key: 'coverSummary', label: '封面简介', type: 'text', placeholder: '一句话简介' },
      { key: 'summary', label: '详细描述', type: 'textarea', placeholder: '产品详细描述' },
      { key: 'sort', label: '排序', type: 'number', placeholder: '数字越小越靠前' }
    ]
  },
  facility: {
    title: '便民服务',
    icon: '🅿️',
    collection: 'content_facilities',
    fields: [
      { key: 'title', label: '名称', type: 'text', required: true, placeholder: '如：古巷停车场' },
      { key: 'type', label: '类型', type: 'select', options: ['服务', '停车', '充电', '洗手间', '超市'] },
      { key: 'distance', label: '距离', type: 'text', placeholder: '如：430m' },
      { key: 'count', label: '数量', type: 'text', placeholder: '如：48个' },
      { key: 'desc', label: '描述', type: 'text', placeholder: '简短描述' },
      { key: 'sort', label: '排序', type: 'number', placeholder: '数字越小越靠前' }
    ]
  },
  mural: {
    title: '墙绘管理',
    icon: '🎨',
    collection: 'content_murals',
    fields: [
      { key: 'title', label: '名称', type: 'text', required: true, placeholder: '如：稻田墙绘' },
      { key: 'location', label: '位置', type: 'text', placeholder: '如：英花村稻田旁' },
      { key: 'time', label: '开放时间', type: 'text', placeholder: '如：全天开放' },
      { key: 'desc', label: '描述', type: 'textarea', placeholder: '墙绘描述' },
      { key: 'sort', label: '排序', type: 'number', placeholder: '数字越小越靠前' }
    ]
  },
  activity: {
    title: '游玩活动',
    icon: '🎯',
    collection: 'content_activities',
    fields: [
      { key: 'title', label: '活动名称', type: 'text', required: true, placeholder: '如：亲子墙绘上色' },
      { key: 'time', label: '活动时间', type: 'text', placeholder: '如：周六 10:00' },
      { key: 'remain', label: '剩余名额', type: 'text', placeholder: '如：剩余 8 位' },
      { key: 'intro', label: '活动介绍', type: 'textarea', placeholder: '活动详细描述' },
      { key: 'sort', label: '排序', type: 'number', placeholder: '数字越小越靠前' }
    ]
  },
  banner: {
    title: '轮播图',
    icon: '🖼️',
    collection: 'content_banners',
    fields: [
      { key: 'title', label: '标题', type: 'text', required: true, placeholder: '如：阿婆粿条汤' },
      { key: 'image', label: '图片', type: 'image', required: true, placeholder: '上传轮播图图片' },
      { key: 'linkType', label: '跳转类型', type: 'select', options: ['shop', 'product', 'none'] },
      { key: 'linkId', label: '跳转目标ID', type: 'text', placeholder: '如：shop-guotiao（跳转类型为none时留空）' },
      { key: 'sort', label: '排序', type: 'number', placeholder: '数字越小越靠前' }
    ]
  }
};

function getAdminPassword() {
  var loginState = wx.getStorageSync('loginState');
  return (loginState && loginState.adminPassword) ? loginState.adminPassword : 'admin888';
}

Page({
  data: {
    contentType: 'shop',
    config: null,
    list: [],
    loading: true,
    showModal: false,
    editingId: null,
    form: {},
    modalTitle: '新增',
    uploading: false
  },

  onLoad: function (options) {
    var type = options.type || 'shop';
    var config = TYPE_CONFIG[type] || TYPE_CONFIG.shop;
    this.setData({
      contentType: type,
      config: config
    });
    wx.setNavigationBarTitle({ title: config.title + '管理' });
  },

  onShow: function () {
    this.loadList();
  },

  noop: function () {},

  loadList: function () {
    this.setData({ loading: true });
    var that = this;
    var collection = this.data.config.collection;

    db.query(collection, { orderBy: 'sort asc' }).then(function (list) {
      that.setData({ list: list || [], loading: false });
    }).catch(function () {
      that.setData({ list: [], loading: false });
    });
  },

  // ========== 新增/编辑 ==========

  onAddTap: function () {
    var form = {};
    this.data.config.fields.forEach(function (f) {
      if (f.type === 'select') {
        form[f.key] = f.options[0];
      } else {
        form[f.key] = '';
      }
    });
    form.status = 'active';
    this.setData({
      showModal: true,
      editingId: null,
      form: form,
      modalTitle: '新增' + this.data.config.title
    });
  },

  onEditTap: function (e) {
    var id = e.currentTarget.dataset.id;
    var item = this.data.list.find(function (x) { return x._id === id; });
    if (!item) return;

    var form = {};
    this.data.config.fields.forEach(function (f) {
      form[f.key] = item[f.key] !== undefined ? item[f.key] : '';
    });
    form.status = item.status || 'active';

    this.setData({
      showModal: true,
      editingId: id,
      form: form,
      modalTitle: '编辑' + this.data.config.title
    });
  },

  onInputChange: function (e) {
    var key = e.currentTarget.dataset.key;
    var value = e.detail.value;
    this.setData({ ['form.' + key]: value });
  },

  onPickerChange: function (e) {
    var key = e.currentTarget.dataset.key;
    var index = e.detail.value;
    var field = this.data.config.fields.find(function (f) { return f.key === key; });
    if (field && field.options) {
      this.setData({ ['form.' + key]: field.options[index] });
    }
  },

  onStatusChange: function (e) {
    var index = e.detail.value;
    var status = index === '0' ? 'active' : 'inactive';
    this.setData({ 'form.status': status });
  },

  // ========== 图片上传 ==========

  onChooseImage: function (e) {
    var that = this;
    var key = e.currentTarget.dataset.key;
    if (this.data.uploading) return;

    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: function (res) {
        var tempFilePath = res.tempFiles[0].tempFilePath;
        that.setData({ uploading: true });
        wx.showLoading({ title: '上传中...' });
        db.uploadImage(tempFilePath, 'banners').then(function (fileID) {
          wx.hideLoading();
          that.setData({ ['form.' + key]: fileID, uploading: false });
        }).catch(function () {
          wx.hideLoading();
          that.setData({ uploading: false });
          wx.showToast({ title: '上传失败', icon: 'none' });
        });
      }
    });
  },

  onCloseModal: function () {
    this.setData({ showModal: false });
  },

  onSaveTap: function () {
    var that = this;
    var config = this.data.config;
    var form = this.data.form;

    for (var i = 0; i < config.fields.length; i++) {
      var f = config.fields[i];
      if (f.required && !form[f.key]) {
        wx.showToast({ title: f.label + '不能为空', icon: 'none' });
        return;
      }
    }

    var data = {};
    config.fields.forEach(function (f) {
      if (form[f.key] !== undefined && form[f.key] !== '') {
        if (f.type === 'number') {
          data[f.key] = parseInt(form[f.key]) || 999;
        } else {
          data[f.key] = form[f.key];
        }
      }
    });
    data.status = form.status || 'active';

    wx.showLoading({ title: '保存中...' });
    var password = getAdminPassword();

    if (that.data.editingId) {
      wx.cloud.callFunction({
        name: 'adminWeb',
        data: { action: 'update', type: that.data.contentType, id: that.data.editingId, adminPassword: password, data: data },
        success: function (res) {
          wx.hideLoading();
          if (res.result && res.result.code === 0) {
            wx.showToast({ title: '已保存', icon: 'success' });
            that.setData({ showModal: false });
            that.loadList();
          } else {
            wx.showToast({ title: res.result.msg || '保存失败', icon: 'none' });
          }
        },
        fail: function () {
          wx.hideLoading();
          wx.showToast({ title: '云函数未部署，请上传 adminWeb', icon: 'none', duration: 3000 });
        }
      });
    } else {
      wx.cloud.callFunction({
        name: 'adminWeb',
        data: { action: 'add', type: that.data.contentType, adminPassword: password, data: data },
        success: function (res) {
          wx.hideLoading();
          if (res.result && res.result.code === 0) {
            wx.showToast({ title: '已添加', icon: 'success' });
            that.setData({ showModal: false });
            that.loadList();
          } else {
            wx.showToast({ title: res.result.msg || '添加失败', icon: 'none' });
          }
        },
        fail: function () {
          wx.hideLoading();
          wx.showToast({ title: '云函数未部署，请上传 adminWeb', icon: 'none', duration: 3000 });
        }
      });
    }
  },

  // ========== 删除 ==========

  onDeleteTap: function (e) {
    var that = this;
    var id = e.currentTarget.dataset.id;
    var title = e.currentTarget.dataset.title;

    wx.showModal({
      title: '确认删除',
      content: '删除「' + title + '」？此操作不可撤销。',
      success: function (res) {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          var password = getAdminPassword();
          wx.cloud.callFunction({
            name: 'adminWeb',
            data: { action: 'delete', type: that.data.contentType, id: id, adminPassword: password },
            success: function (res) {
              wx.hideLoading();
              if (res.result && res.result.code === 0) {
                wx.showToast({ title: '已删除', icon: 'success' });
                that.loadList();
              } else {
                wx.showToast({ title: '删除失败', icon: 'none' });
              }
            },
            fail: function () {
              wx.hideLoading();
              wx.showToast({ title: '云函数未部署，请上传 adminWeb', icon: 'none', duration: 3000 });
            }
          });
        }
      }
    });
  },

  // ========== 切换状态 ==========

  onToggleStatus: function (e) {
    var that = this;
    var id = e.currentTarget.dataset.id;
    var item = this.data.list.find(function (x) { return x._id === id; });
    if (!item) return;

    var newStatus = item.status === 'active' ? 'inactive' : 'active';
    var password = getAdminPassword();

    wx.cloud.callFunction({
      name: 'adminWeb',
      data: { action: 'update', type: that.data.contentType, id: id, adminPassword: password, data: { status: newStatus } },
      success: function (res) {
        if (res.result && res.result.code === 0) {
          wx.showToast({ title: newStatus === 'active' ? '已上架' : '已下架', icon: 'none' });
          that.loadList();
        } else {
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      },
      fail: function () {
        wx.showToast({ title: '云函数未部署，请上传 adminWeb', icon: 'none', duration: 3000 });
      }
    });
  }
});
