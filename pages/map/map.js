const db = require('../../utils/cloud-db.js');

// 硬编码默认数据（云数据库为空时兜底）
const DEFAULT_POINTS = [
  { name: "游客服务中心", type: "服务", distance: "280m", desc: "咨询、休息、路线领取" },
  { name: "古巷停车场", type: "停车", distance: "430m", desc: "约 48 个车位，靠近美食街入口" },
  { name: "东埕充电站", type: "充电", distance: "620m", desc: "8 个快充桩，支持扫码支付" },
  { name: "墙绘广场洗手间", type: "洗手间", distance: "760m", desc: "靠近亲子墙绘区" },
  { name: "村口便民超市", type: "超市", distance: "520m", desc: "饮用水、雨具和简餐补给" }
];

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
    points: DEFAULT_POINTS,
    filteredPoints: [],
    allPoints: DEFAULT_POINTS
  },

  onLoad() {
    var that = this;
    // 从云数据库加载设施数据
    db.query('content_facilities', { where: { status: 'active' }, orderBy: ['sort', 'asc'] }).then(function(data) {
      if (data && data.length > 0) {
        var points = data.map(function(item) {
          return {
            name: item.name || item.title,
            type: item.type || item.facilityType || '服务',
            distance: item.distance || '',
            desc: item.desc || item.description || ''
          };
        });
        that.setData({ points: points, allPoints: points });
      }
      that.filterPoints(0);
    }).catch(function() {
      that.filterPoints(0);
    });
  },

  onTabTap(event) {
    var index = Number(event.currentTarget.dataset.index);
    this.filterPoints(index);
  },

  filterPoints(index) {
    var type = this.data.tabs[index].type;
    var allPoints = this.data.allPoints.length > 0 ? this.data.allPoints : DEFAULT_POINTS;
    var filteredPoints = type === "全部"
      ? allPoints
      : allPoints.filter(function(point) { return point.type === type; });

    this.setData({
      activeTab: index,
      filteredPoints: filteredPoints
    });
  },

  onStartNavigation(event) {
    wx.showToast({
      title: "开始导航：" + event.currentTarget.dataset.name,
      icon: "none"
    });
  }
});
