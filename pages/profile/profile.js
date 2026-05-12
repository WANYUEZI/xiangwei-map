Page({
  data: {
    isLoggedIn: false,
    user: {
      name: "乡味游客",
      desc: "收藏路线、预约活动、记录打卡"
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
    const myBookings = wx.getStorageSync("myBookings") || [];
    const myRoutes = wx.getStorageSync("myRoutes") || [];
    const myReviews = wx.getStorageSync("myReviews") || [];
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
    this.setData({ entries });
  },

  onLoginTap() {
    this.setData({
      isLoggedIn: true
    });
    wx.showToast({
      title: "登录成功",
      icon: "none"
    });
  },

  onLogoutTap() {
    this.setData({
      isLoggedIn: false
    });
  },

  onEntryTap(event) {
    const url = event.currentTarget.dataset.url;
    if (!url) {
      return;
    }

    wx.navigateTo({
      url
    });
  }
});
