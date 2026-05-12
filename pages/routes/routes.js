Page({
  data: {
    routes: [
      {
        id: "route-half-day",
        title: "半日烟火路线",
        duration: "3.5小时",
        stops: ["阿婆粿条汤", "农产品展销馆", "墙绘打卡广场"],
        highlight: "适合第一次到访游客",
        used: false
      },
      {
        id: "route-family",
        title: "亲子研学路线",
        duration: "5小时",
        stops: ["古巷手工面", "亲子墙绘上色", "农田沉浸研学"],
        highlight: "适合家庭周末体验",
        used: false
      }
    ]
  },

  onShow() {
    const myRoutes = wx.getStorageSync("myRoutes") || [];
    const routes = this.data.routes.map((route) => ({
      ...route,
      used: myRoutes.some((item) => item.id === route.id)
    }));
    this.setData({ routes });
  },

  onUseRoute(event) {
    const id = event.currentTarget.dataset.id;
    const route = this.data.routes.find((item) => item.id === id);
    if (!route || route.used) {
      return;
    }

    const myRoutes = wx.getStorageSync("myRoutes") || [];
    myRoutes.push({
      id: route.id,
      title: route.title,
      duration: route.duration,
      status: "已使用"
    });
    wx.setStorageSync("myRoutes", myRoutes);

    const routes = this.data.routes.map((item) => item.id === id ? { ...item, used: true } : item);
    this.setData({ routes });

    wx.showToast({
      title: "已加入我的路线",
      icon: "none"
    });
  }
});
