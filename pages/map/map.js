Page({
  data: {
    tabs: [
      { label: "全部", type: "全部" },
      { label: "停车", type: "停车" },
      { label: "充电", type: "充电" },
      { label: "洗手间", type: "洗手间" },
      { label: "超市", type: "超市" }
    ],
    activeTab: 0,
    points: [
      { name: "游客服务中心", type: "服务", distance: "280m", desc: "咨询、休息、路线领取" },
      { name: "古巷停车场", type: "停车", distance: "430m", desc: "约 48 个车位，靠近美食街入口" },
      { name: "东埕充电站", type: "充电", distance: "620m", desc: "8 个快充桩，支持扫码支付" },
      { name: "墙绘广场洗手间", type: "洗手间", distance: "760m", desc: "靠近亲子墙绘区" },
      { name: "村口便民超市", type: "超市", distance: "520m", desc: "饮用水、雨具和简餐补给" }
    ],
    filteredPoints: []
  },

  onLoad() {
    this.filterPoints(0);
  },

  onTabTap(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.filterPoints(index);
  },

  filterPoints(index) {
    const type = this.data.tabs[index].type;
    const filteredPoints = type === "全部"
      ? this.data.points
      : this.data.points.filter((point) => point.type === type);

    this.setData({
      activeTab: index,
      filteredPoints
    });
  },

  onStartNavigation(event) {
    wx.showToast({
      title: "开始导航：" + event.currentTarget.dataset.name,
      icon: "none"
    });
  }
});
