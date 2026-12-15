const db = require('../../utils/cloud-db.js');

// 分类页面元数据（仅标题/副标题，与具体内容无关）
const CONTENT_META = {
  food: { title: '美食探店', subtitle: '本地老店和特色小吃' },
  farm: { title: '农产品', subtitle: '特产图文、视频和直播广告' },
  service: { title: '便民服务', subtitle: '停车、充电、洗手间和超市' },
  mural: { title: '墙绘打卡', subtitle: '打卡导航、晒图和留言反馈' }
};

// 分类类型到云数据库集合的映射
const TYPE_TO_COLLECTION = {
  food: 'content_shops',
  farm: 'content_products',
  service: 'content_facilities',
  mural: 'content_murals'
};

Page({
  data: {
    title: '',
    subtitle: '',
    cards: []
  },

  onLoad(options) {
    var type = options.type || 'food';
    var meta = CONTENT_META[type] || CONTENT_META.food;
    this.setData({ title: meta.title, subtitle: meta.subtitle });

    // 从云数据库加载最新内容
    var collection = TYPE_TO_COLLECTION[type];
    if (!collection) return;
    var that = this;
    db.query(collection, { where: { status: 'active' }, orderBy: 'sort asc' })
      .then(function (data) {
        if (data && data.length > 0) {
          var cards = data.map(function (item) {
            return {
              id: item.id || item._id,
              title: item.title || item.name,
              images: item.images || []
            };
          });
          that.setData({ cards: cards });
        } else {
          // 云数据为空：清空列表，避免显示写死内容
          that.setData({ cards: [] });
        }
      })
      .catch(function () {
        that.setData({ cards: [] });
      });
  },

  onOpenDetail(event) {
    wx.navigateTo({
      url: '/pages/detail/detail?id=' + event.currentTarget.dataset.id
    });
  }
});
