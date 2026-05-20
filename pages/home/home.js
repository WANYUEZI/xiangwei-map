Page({
  data: {
    stats: [
      { value: "12", label: "本地老店" },
      { value: "6", label: "墙绘点位" },
      { value: "4", label: "亲子活动" }
    ],
    quickEntries: [
      { icon: "食", title: "美食探店", desc: "粿条汤/手工面/鼎了粿", type: "food" },
      { icon: "农", title: "农产品", desc: "特产图文与直播广告", type: "farm" },
      { icon: "停", title: "便民服务", desc: "停车/充电/洗手间", type: "service" },
      { icon: "画", title: "墙绘打卡", desc: "导航点位与晒图活动", type: "mural" }
    ],
    shops: [
      {
        name: "阿婆粿条汤",
        coverText: "粿汤",
        tag: "老店 32 年",
        distance: "1.2km",
        score: "4.8",
        starFills: ["100%", "100%", "100%", "100%", "80%"],
        desc: "清甜骨汤、现切粿条，适合作为清晨第一站。",
        coverClass: "shop-card__photo--gold",
        id: "shop-guotiao"
      },
      {
        name: "古巷手工面",
        coverText: "手面",
        tag: "非遗手作",
        distance: "860m",
        score: "4.7",
        starFills: ["100%", "100%", "100%", "100%", "70%"],
        desc: "开放式揉面窗口，适合拍摄短视频和亲子体验。",
        coverClass: "shop-card__photo--green",
        id: "shop-noodle"
      }
    ],
    farmProducts: [
      { name: "坪埔竹笋", label: "淘宝在售", colorClass: "product-card--red", id: "farm-bamboo-shoots" },
      { name: "新亨菜脯", label: "淘宝在售", colorClass: "product-card--green", id: "farm-vegetable" },
      { name: "仙美冬菜", label: "淘宝在售", colorClass: "product-card--gold", id: "farm-dongcai" },
      { name: "仙美金桔油", label: "淘宝在售", colorClass: "product-card--red", id: "farm-oil" },
      { name: "仙美乌榄", label: "淘宝在售", colorClass: "product-card--green", id: "farm-wulan" },
      { name: "硕联糖葱薄饼", label: "淘宝在售", colorClass: "product-card--gold", id: "farm-cookie" },
    ],
    services: [
      { name: "停车场", count: "3处" },
      { name: "充电桩", count: "8个" },
      { name: "洗手间", count: "5处" },
      { name: "便利超市", count: "2家" }
    ],
    routes: [
      {
        title: "半日烟火路线",
        meta: "老店早餐 - 农产品展销 - 墙绘打卡",
        duration: "3.5小时",
        id: "route-half-day"
      },
      {
        title: "亲子研学路线",
        meta: "手工面体验 - 亲子墙绘上色 - 晒图留言",
        duration: "5小时",
        id: "route-family"
      }
    ],
    activities: [
      { title: "亲子墙绘上色", time: "周六 10:00", remain: "剩余 8 位", id: "paint", used: false },
      { title: "农田沉浸研学", time: "周日 14:30", remain: "剩余 12 位", id: "study", used: false }
    ]
  },

  onShow() {
    const myBookings = wx.getStorageSync("myBookings") || [];
    const activities = this.data.activities.map((activity) => ({
      ...activity,
      used: myBookings.some((item) => item.id === activity.id)
    }));
    this.setData({ activities });
  },

  onNavigateTap(event) {
    wx.navigateTo({
      url: "/pages/map/map"
    });
  },

  onRoutesTap() {
    wx.navigateTo({
      url: "/pages/routes/routes"
    });
  },

  onCategoryTap(event) {
    const type = event.currentTarget.dataset.type || "food";
    wx.navigateTo({
      url: "/pages/category/category?type=" + type
    });
  },

  onDetailTap(event) {
    const id = event.currentTarget.dataset.id || "shop-guotiao";
    wx.navigateTo({
      url: "/pages/detail/detail?id=" + id
    });
  },

  onActivityDetailTap(event) {
    const id = event.currentTarget.dataset.id || "paint";
    wx.navigateTo({
      url: "/pages/activity/activity?id=" + id
    });
  },

  onReserveTap(event) {
    const id = event.currentTarget.dataset.id || "paint";
    const activity = this.data.activities.find((item) => item.id === id);
    if (!activity || activity.used) {
      return;
    }
    wx.navigateTo({
      url: "/pages/booking-form/booking-form?id=" + activity.id + "&title=" + encodeURIComponent(activity.title) + "&remain=" + encodeURIComponent(activity.remain)
    });
  }
});
