const db = require('../../utils/cloud-db.js');

// 硬编码默认数据（云数据库为空时兜底）
const DEFAULT_POINTS = [
  { id: 'service-center', name: '游客服务中心', type: '服务', count: '', desc: '咨询、休息、路线领取' },
  { id: 'service-parking', name: '古巷停车场', type: '停车', count: '48个', desc: '约 48 个车位，靠近美食街入口' },
  { id: 'service-charging', name: '东埕充电站', type: '充电', count: '8个', desc: '8 个快充桩，支持扫码支付' },
  { id: 'service-restroom', name: '墙绘广场洗手间', type: '洗手间', count: '', desc: '靠近亲子墙绘区' },
  { id: 'service-shop', name: '村口便民超市', type: '超市', count: '', desc: '饮用水、雨具和简餐补给' }
];

Page({
  data: {
    tabs: [
      { label: '全部', type: '全部' },
      { label: '停车', type: '停车' },
      { label: '充电', type: '充电' },
      { label: '洗手间', type: '洗手间' },
      { label: '超市', type: '超市' }
    ],
    activeTab: 0,
    points: DEFAULT_POINTS,
    filteredPoints: [],
    allPoints: DEFAULT_POINTS
  },

  onLoad() {
    var that = this;
    // 从云数据库加载设施数据
    db.query('content_facilities', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then(function (data) {
        if (data && data.length > 0) {
          var points = data.map(function (item) {
            return {
              id: item.id || item._id,
              name: item.name || item.title,
              type: item.type || item.facilityType || '服务',
              count: item.count || '',
              desc: item.desc || item.description || ''
            };
          });
          that.setData({ points: points, allPoints: points });
        }
        that.filterPoints(0);
      })
      .catch(function () {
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
    var filteredPoints =
      type === '全部'
        ? allPoints
        : allPoints.filter(function (point) {
            return point.type === type;
          });

    this.setData({
      activeTab: index,
      filteredPoints: filteredPoints
    });
  },

  // 查看便民设施详情（跳转到 detail 页面）
  onViewDetail(event) {
    var id = event.currentTarget.dataset.id || 'service-center';
    wx.navigateTo({
      url: '/pages/detail/detail?id=' + id
    });
  }
});
