// pages/admin-accounts/admin-accounts.js
// 管理员账号管理 — 列表/新增/编辑/删除/启用禁用
var adminConfig = require('../../utils/admin-config.js');

function getAdminPassword() {
  var loginState = wx.getStorageSync('loginState');
  return loginState && loginState.adminPassword ? loginState.adminPassword : adminConfig.ADMIN_PASSWORD;
}

Page({
  data: {
    list: [],
    loading: true,
    showModal: false,
    editingId: null,
    modalTitle: '新增管理员',
    form: {
      username: '',
      password: '',
      nickName: '',
      status: 'active'
    }
  },

  onShow: function () {
    this.loadList();
  },

  noop: function () {},

  loadList: function () {
    this.setData({ loading: true });
    var that = this;
    var password = getAdminPassword();

    wx.cloud.callFunction({
      name: 'adminWeb',
      data: {
        action: 'adminList',
        adminPassword: password
      },
      success: function (res) {
        if (res.result && res.result.code === 0) {
          var list = (res.result.data || []).map(function (item) {
            return {
              _id: item._id,
              username: item.username,
              nickName: item.nickName || item.username,
              role: item.role || 'admin',
              roleLabel: item.role === 'super' ? '超级管理员' : '普通管理员',
              status: item.status || 'active',
              isSuper: item.isSuper || item.role === 'super',
              createTimeStr: item.createTime ? that.formatDate(item.createTime) : '—'
            };
          });
          that.setData({ list: list, loading: false });
        } else {
          that.setData({ list: [], loading: false });
          wx.showToast({ title: '加载失败', icon: 'none' });
        }
      },
      fail: function () {
        that.setData({ list: [], loading: false });
        wx.showToast({ title: '请先上传 adminWeb 云函数', icon: 'none', duration: 3000 });
      }
    });
  },

  formatDate: function (ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    var pad = function (n) {
      return n < 10 ? '0' + n : '' + n;
    };
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate());
  },

  // ========== 新增/编辑 ==========

  onAddTap: function () {
    this.setData({
      showModal: true,
      editingId: null,
      modalTitle: '新增管理员',
      form: {
        username: '',
        password: '',
        nickName: '',
        status: 'active'
      }
    });
  },

  onEditTap: function (e) {
    var id = e.currentTarget.dataset.id;
    var item = this.data.list.find(function (x) {
      return x._id === id;
    });
    if (!item || item.isSuper) return;

    this.setData({
      showModal: true,
      editingId: id,
      modalTitle: '编辑管理员',
      form: {
        username: item.username,
        password: '',
        nickName: item.nickName,
        status: item.status
      }
    });
  },

  onInputChange: function (e) {
    var key = e.currentTarget.dataset.key;
    this.setData({ ['form.' + key]: e.detail.value });
  },

  onStatusChange: function (e) {
    var status = e.detail.value === '0' ? 'active' : 'inactive';
    this.setData({ 'form.status': status });
  },

  onCloseModal: function () {
    this.setData({ showModal: false });
  },

  onSaveTap: function () {
    var that = this;
    var form = this.data.form;

    if (!form.username.trim()) {
      wx.showToast({ title: '请输入用户名', icon: 'none' });
      return;
    }
    if (!that.data.editingId && !form.password.trim()) {
      wx.showToast({ title: '请输入密码', icon: 'none' });
      return;
    }

    var data = {
      nickName: form.nickName || form.username,
      status: form.status
    };
    if (form.password) {
      data.password = form.password;
    }

    wx.showLoading({ title: '保存中...' });
    var password = getAdminPassword();

    if (that.data.editingId) {
      wx.cloud.callFunction({
        name: 'adminWeb',
        data: {
          action: 'adminUpdate',
          id: that.data.editingId,
          adminPassword: password,
          data: data
        },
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
          wx.showToast({ title: '请先上传 adminWeb 云函数', icon: 'none', duration: 3000 });
        }
      });
    } else {
      data.username = form.username;
      if (!data.password) delete data.password;
      wx.cloud.callFunction({
        name: 'adminWeb',
        data: {
          action: 'adminCreate',
          adminPassword: password,
          data: data
        },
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
          wx.showToast({ title: '请先上传 adminWeb 云函数', icon: 'none', duration: 3000 });
        }
      });
    }
  },

  // ========== 删除 ==========

  onDeleteTap: function (e) {
    var that = this;
    var id = e.currentTarget.dataset.id;
    var username = e.currentTarget.dataset.username;

    wx.showModal({
      title: '确认删除',
      content: '删除管理员「' + username + '」？该账号将无法登录。',
      success: function (res) {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          var password = getAdminPassword();
          wx.cloud.callFunction({
            name: 'adminWeb',
            data: {
              action: 'adminDelete',
              id: id,
              adminPassword: password
            },
            success: function (res) {
              wx.hideLoading();
              if (res.result && res.result.code === 0) {
                wx.showToast({ title: '已删除', icon: 'success' });
                that.loadList();
              } else {
                wx.showToast({ title: res.result.msg || '删除失败', icon: 'none' });
              }
            },
            fail: function () {
              wx.hideLoading();
              wx.showToast({ title: '请先上传 adminWeb 云函数', icon: 'none', duration: 3000 });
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
    var item = this.data.list.find(function (x) {
      return x._id === id;
    });
    if (!item || item.isSuper) return;

    var newStatus = item.status === 'active' ? 'inactive' : 'active';
    var password = getAdminPassword();

    wx.cloud.callFunction({
      name: 'adminWeb',
      data: {
        action: 'adminUpdate',
        id: id,
        adminPassword: password,
        data: { status: newStatus }
      },
      success: function (res) {
        if (res.result && res.result.code === 0) {
          wx.showToast({ title: newStatus === 'active' ? '已启用' : '已禁用', icon: 'none' });
          that.loadList();
        } else {
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      },
      fail: function () {
        wx.showToast({ title: '请先上传 adminWeb 云函数', icon: 'none', duration: 3000 });
      }
    });
  }
});
