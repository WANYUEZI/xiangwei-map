Page({
  data: {
    isLoggedIn: false,
    isAdmin: false,
    // 登录弹窗
    showLoginModal: false,
    modalMode: 'normal', // 'normal' | 'admin'
    agreeChecked: false,
    // 管理员登录表单
    adminAccount: '',
    adminPassword: '',
    // 想买清单
    buyList: [],
    // 用户信息
    user: {
      name: "乡味游客",
      desc: "收藏路线、预约活动、记录打卡",
      avatar: ""
    },
    entries: [
      { title: "我的预约", desc: "亲子活动与研学课程", count: "0", url: "/pages/user-bookings/user-bookings" },
      { title: "我的路线", desc: "已使用的文旅推荐路线", count: "0", url: "/pages/user-routes/user-routes" },
      { title: "打卡记录", desc: "墙绘晒图与路线足迹", count: "6", url: "/pages/user-checkins/user-checkins" },
      { title: "评价留言", desc: "老店美食和农产品反馈", count: "2", url: "/pages/user-reviews/user-reviews" }
    ],
    tools: [
      { title: "联系客服", url: "/pages/user-support/user-support" },
      { title: "意见反馈", url: "/pages/user-feedback/user-feedback" },
      { title: "关于乡味地图", url: "/pages/user-about/user-about" }
    ]
  },

  onShow() {
    // 恢复登录状态
    const loginState = wx.getStorageSync('loginState');
    if (loginState) {
      this.setData({
        isLoggedIn: true,
        isAdmin: loginState.isAdmin || false,
        'user.name': loginState.nickName || '乡味游客',
        'user.desc': loginState.isAdmin ? '乡味地图后台管理' : '收藏路线、预约活动、记录打卡',
        'user.avatar': loginState.avatarUrl || ''
      });
    }

    // 刷新各板块计数
    const myBookings = wx.getStorageSync("myBookings") || [];
    const myRoutes = wx.getStorageSync("myRoutes") || [];
    const myReviews = wx.getStorageSync("myReviews") || [];
    const buyList = wx.getStorageSync("buyList") || [];
    const entries = this.data.entries.map((entry) => {
      if (entry.title === "我的预约") {
        return { ...entry, count: String(myBookings.length) };
      }
      if (entry.title === "我的路线") {
        return { ...entry, count: String(myRoutes.length) };
      }
      if (entry.title === "评价留言") {
        return { ...entry, count: String(2 + myReviews.length) };
      }
      return entry;
    });
    this.setData({ entries, buyList });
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
        desc: loginData.isAdmin ? '乡味地图后台管理' : '收藏路线、预约活动、记录打卡',
        avatar: loginData.avatarUrl || ''
      }
    });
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

    // 简易管理员验证（生产环境请对接后端 API）
    const ADMIN_ACCOUNT = 'admin';
    const ADMIN_PASSWORD = 'admin888';

    if (adminAccount === ADMIN_ACCOUNT && adminPassword === ADMIN_PASSWORD) {
      this.doLogin({
        nickName: '管理员',
        avatarUrl: '',
        isAdmin: true
      });
    } else {
      wx.showToast({ title: '账号或密码错误', icon: 'none' });
    }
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
          let buyList = wx.getStorageSync('buyList') || [];
          buyList = buyList.filter(item => item.id !== id);
          wx.setStorageSync('buyList', buyList);
          this.setData({ buyList });
          wx.showToast({ title: '已移除', icon: 'success' });
        }
      }
    });
  }
});
