const db = require('../../utils/cloud-db.js');
const adminConfig = require('../../utils/admin-config.js');

Page({
  data: {
    isLoggedIn: false,
    isAdmin: false,
    showLoginModal: false,
    modalMode: 'normal',
    agreeChecked: false,
    adminAccount: '',
    adminPassword: '',
    buyList: [],
    user: {
      name: '乡味游客',
      desc: '收藏路线、预约活动、分享美食',
      avatar: ''
    },
    entries: [
      { title: '我的预约', desc: '亲子活动与研学课程', count: '0', url: '/pages/user-bookings/user-bookings' },
      { title: '收藏店家', desc: '我收藏的美食探店', count: '0', url: '/pages/user-fav-shops/user-fav-shops' },
      { title: '我的路线', desc: '已使用的文旅推荐路线', count: '0', url: '/pages/user-routes/user-routes' },
      { title: '评价留言', desc: '老店美食和农产品反馈', count: '0', url: '/pages/user-reviews/user-reviews' },
      { title: '问卷中心', desc: '参与调查，帮助改进', count: '0', url: '/pages/survey-list/survey-list' }
    ],
    tools: []
  },

  onShow() {
    const loginState = wx.getStorageSync('loginState');
    if (loginState) {
      this.setData({
        isLoggedIn: true,
        isAdmin: loginState.isAdmin || false,
        'user.name': loginState.nickName || '乡味游客',
        'user.desc': loginState.isAdmin ? '乡味地图后台管理' : '收藏路线、预约活动、分享美食',
        'user.avatar': loginState.avatarUrl || ''
      });
    }

    this.updateAdminEntry();
    this.migrateLocalToCloud();
    this.loadCloudData();

    // 过滤管理员专属工具项
    const allTools = [
      { title: '联系客服', url: '/pages/user-support/user-support' },
      { title: '意见反馈', url: '/pages/user-feedback/user-feedback' },
      { title: '关于乡味地图', url: '/pages/user-about/user-about' }
    ];
    const filteredTools = allTools.filter((t) => !t.adminOnly || this.data.isAdmin);
    this.setData({ tools: filteredTools });
  },

  updateAdminEntry() {
    var isAdmin = this.data.isAdmin;
    var entries = this.data.entries;
    var hasAdmin = entries.some(function (e) {
      return e.title === '管理面板';
    });

    if (isAdmin && !hasAdmin) {
      entries.unshift({
        title: '管理面板',
        desc: '审核评价、管理预约、处理反馈',
        count: '',
        url: '/pages/admin-panel/admin-panel',
        isAdmin: true
      });
      this.setData({ entries: entries });
    } else if (!isAdmin && hasAdmin) {
      entries = entries.filter(function (e) {
        return e.title !== '管理面板';
      });
      this.setData({ entries: entries });
    }
  },

  migrateLocalToCloud() {
    if (wx.getStorageSync('cloudMigrated')) return;

    var buyList = wx.getStorageSync('buyList') || [];
    if (buyList.length > 0) {
      buyList.forEach(function (item) {
        db.add('buy_list', {
          productId: item.id,
          title: item.title,
          tag: item.tag || '',
          createTime: new Date(item.addedTime || Date.now())
        });
      });
      wx.removeStorageSync('buyList');
    }

    var myReviews = wx.getStorageSync('myReviews') || [];
    if (myReviews.length > 0) {
      myReviews.forEach(function (item) {
        db.callFunc('addReview', {
          target: item.target,
          score: item.score,
          text: item.text,
          images: item.images || []
        });
      });
      wx.removeStorageSync('myReviews');
    }

    var feedbackList = wx.getStorageSync('feedbackList') || [];
    if (feedbackList.length > 0) {
      feedbackList.forEach(function (item) {
        db.callFunc('submitFeedback', {
          type: item.type,
          typeLabel: item.typeLabel,
          content: item.content,
          contact: item.contact,
          images: item.images || []
        });
      });
      wx.removeStorageSync('feedbackList');
    }

    var myBookings = wx.getStorageSync('myBookings') || [];
    if (myBookings.length > 0) {
      myBookings.forEach(function (item) {
        db.callFunc('addBooking', {
          activityId: item.id,
          title: item.title,
          date: (item.time || '').split(' ')[0] || '',
          timeSlot: (item.time || '').split(' ')[1] || '',
          people: item.people,
          contact: item.contact,
          phone: item.phone,
          note: item.note || ''
        });
      });
      wx.removeStorageSync('myBookings');
    }

    var myRoutes = wx.getStorageSync('myRoutes') || [];
    if (myRoutes.length > 0) {
      myRoutes.forEach(function (item) {
        db.add('routes_used', {
          routeId: item.id,
          title: item.title,
          duration: item.duration,
          status: item.status || '已使用',
          createTime: new Date()
        });
      });
      wx.removeStorageSync('myRoutes');
    }

    wx.setStorageSync('cloudMigrated', true);
    console.log('[迁移] 本地数据已迁移到云端');
  },

  loadCloudData() {
    var that = this;

    db.query('bookings').then(function (list) {
      var entries = that.data.entries.map(function (entry) {
        if (entry.title === '我的预约') {
          return Object.assign({}, entry, { count: String(list.length) });
        }
        return entry;
      });
      that.setData({ entries: entries });
    });

    db.query('reviews').then(function (list) {
      var entries = that.data.entries.map(function (entry) {
        if (entry.title === '评价留言') {
          return Object.assign({}, entry, { count: String(list.length) });
        }
        return entry;
      });
      that.setData({ entries: entries });
    });

    db.query('routes_used').then(function (list) {
      var entries = that.data.entries.map(function (entry) {
        if (entry.title === '我的路线') {
          return Object.assign({}, entry, { count: String(list.length) });
        }
        return entry;
      });
      that.setData({ entries: entries });
    });

    db.query('buy_list', { orderBy: 'createTime desc' }).then(function (list) {
      var buyList = list.map(function (item) {
        return {
          id: item._id,
          productId: item.productId,
          title: item.title,
          tag: item.tag || '',
          addedTime: new Date(item.createTime).getTime()
        };
      });
      that.setData({ buyList: buyList });
    });

    db.query('surveys', { where: { status: 'published' } }).then(function (list) {
      var entries = that.data.entries.map(function (entry) {
        if (entry.title === '问卷中心') {
          return Object.assign({}, entry, { count: String((list || []).length) });
        }
        return entry;
      });
      that.setData({ entries: entries });
    });

    // 查询收藏店家数量（本地 + 云端去重）
    var localFavIds = [];
    try {
      localFavIds = (wx.getStorageSync('fav_shops') || [])
        .map(function (item) {
          return typeof item === 'string' ? item : item && item.shopId;
        })
        .filter(function (id) {
          return id;
        });
    } catch (e) {}

    db.query('fav_shops')
      .then(function (list) {
        var cloudIds = (list || []).map(function (item) {
          return item.shopId;
        });
        var allIds = localFavIds.slice();
        cloudIds.forEach(function (id) {
          if (allIds.indexOf(id) < 0) allIds.push(id);
        });
        var count = allIds.length;
        var entries = that.data.entries.map(function (entry) {
          if (entry.title === '收藏店家') {
            return Object.assign({}, entry, { count: String(count) });
          }
          return entry;
        });
        that.setData({ entries: entries });
      })
      .catch(function (err) {
        console.error('[profile] 加载收藏数量失败:', err);
        var entries = that.data.entries.map(function (entry) {
          if (entry.title === '收藏店家') {
            return Object.assign({}, entry, { count: String(localFavIds.length) });
          }
          return entry;
        });
        that.setData({ entries: entries });
      });
  },

  // ========== 弹窗控制 ==========

  // 点击"微信一键登录"按钮 → 打开弹窗
  onLoginTap() {
    this.setData({
      showLoginModal: true,
      modalMode: 'normal',
      agreeChecked: false
    });
  },

  // 关闭弹窗
  onCloseModal() {
    this.setData({ showLoginModal: false });
  },

  // 阻止弹窗背景滚动穿透
  noop() {},

  // ========== 普通用户登录 ==========

  // 勾选/取消同意协议
  onAgreeChange() {
    this.setData({ agreeChecked: !this.data.agreeChecked });
  },

  // 确认登录（弹窗内点击"同意并登录"）
  onConfirmLogin() {
    if (!this.data.agreeChecked) {
      wx.showToast({ title: '请先勾选同意用户协议', icon: 'none' });
      return;
    }

    // 调用微信授权获取用户信息
    wx.getUserProfile({
      desc: '用于完善个人资料',
      success: (res) => {
        const userInfo = res.userInfo;
        this.doLogin({
          nickName: userInfo.nickName,
          avatarUrl: userInfo.avatarUrl,
          isAdmin: false
        });
      },
      fail: () => {
        // 用户拒绝授权，仍允许基础登录
        this.doLogin({
          nickName: '乡味游客',
          avatarUrl: '',
          isAdmin: false
        });
      }
    });
  },

  // 执行登录
  doLogin(loginData) {
    this.setData({
      isLoggedIn: true,
      isAdmin: loginData.isAdmin,
      showLoginModal: false,
      user: {
        name: loginData.nickName,
        desc: loginData.isAdmin ? '乡味地图后台管理' : '收藏路线、预约活动、分享美食',
        avatar: loginData.avatarUrl || ''
      }
    });
    this.updateAdminEntry();
    wx.setStorageSync('loginState', loginData);
    wx.showToast({ title: '登录成功', icon: 'success' });
  },

  // ========== 管理员登录 ==========

  // 弹窗内点击"管理员登录"
  onAdminEntry() {
    this.setData({
      modalMode: 'admin',
      adminAccount: '',
      adminPassword: ''
    });
  },

  // 管理员表单 → 返回普通登录
  onBackToNormal() {
    this.setData({ modalMode: 'normal' });
  },

  // 管理员账号输入
  onAdminAccountInput(e) {
    this.setData({ adminAccount: e.detail.value });
  },

  // 管理员密码输入
  onAdminPasswordInput(e) {
    this.setData({ adminPassword: e.detail.value });
  },

  // 管理员登录提交
  onAdminLogin() {
    const { adminAccount, adminPassword } = this.data;
    if (!adminAccount.trim()) {
      wx.showToast({ title: '请输入管理员账号', icon: 'none' });
      return;
    }
    if (!adminPassword.trim()) {
      wx.showToast({ title: '请输入管理员密码', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '登录中...' });

    // 调用云函数验证管理员账号（支持数据库管理员 + 超级管理员）
    wx.cloud.callFunction({
      name: 'adminManage',
      data: {
        action: 'adminLogin',
        username: adminAccount,
        password: adminPassword
      },
      success: (res) => {
        wx.hideLoading();
        if (res.result && res.result.code === 0 && res.result.data) {
          var adminData = res.result.data;
          this.doLogin({
            nickName: adminData.nickName || '管理员',
            avatarUrl: '',
            isAdmin: true,
            adminPassword: adminData.password || adminPassword
          });
        } else {
          wx.showToast({ title: res.result.msg || '账号或密码错误', icon: 'none' });
        }
      },
      fail: () => {
        wx.hideLoading();
        // 降级：云函数不可用时使用本地默认账号校验（默认值见 utils/admin-config.js）
        if (adminAccount === adminConfig.ADMIN_ACCOUNT && adminPassword === adminConfig.ADMIN_PASSWORD) {
          this.doLogin({
            nickName: '管理员',
            avatarUrl: '',
            isAdmin: true,
            adminPassword: adminPassword
          });
        } else {
          wx.showToast({ title: '账号或密码错误', icon: 'none' });
        }
      }
    });
  },

  // ========== 退出登录 ==========

  onLogoutTap() {
    wx.showModal({
      title: '确认退出',
      content: '退出后需要重新登录',
      success: (res) => {
        if (res.confirm) {
          this.setData({
            isLoggedIn: false,
            isAdmin: false
          });
          wx.removeStorageSync('loginState');
        }
      }
    });
  },

  // ========== 板块跳转 ==========

  onEntryTap(event) {
    const url = event.currentTarget.dataset.url;
    if (!url) {
      return;
    }
    wx.navigateTo({
      url
    });
  },

  // ========== 想买清单 ==========

  // 删除想买清单中的某一项
  onDeleteBuyItem(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '确认移除',
      content: '确定要从想买清单中移除吗？',
      success: (res) => {
        if (res.confirm) {
          db.remove('buy_list', id)
            .then(() => {
              var buyList = this.data.buyList.filter(function (item) {
                return item.id !== id;
              });
              this.setData({ buyList: buyList });
              wx.showToast({ title: '已移除', icon: 'success' });
            })
            .catch(() => {
              wx.showToast({ title: '移除失败', icon: 'none' });
            });
        }
      }
    });
  }
});
