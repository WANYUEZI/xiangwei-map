const db = require('../../utils/cloud-db.js');

const CONTENT = {
  food: {
    title: "美食探店",
    subtitle: "本地老店和特色小吃",
    cards: [
      { id: "shop-guotiao", title: "阿婆粿条汤" },
      { id: "shop-noodle", title: "古巷手工面" },
      { id: "shop-dingleguo", title: "鼎了粿老铺" }
    ]
  },
  farm: {
    title: "农产品",
    subtitle: "特产图文、视频和直播广告",
    cards: [
      { id: "farm-bamboo-shoots", title: "坪埔竹笋" },
      { id: "farm-vegetable", title: "新亨菜脯" },
      { id: "farm-dongcai", title: "仙美冬菜" },
      { id: "farm-oil", title: "仙美金桔油" },
      { id: "farm-wulan", title: "仙美乌榄" },
      { id: "farm-cookie", title: "硕联糖葱薄饼" }
    ]
  },
  service: {
    title: "便民服务",
    subtitle: "停车、充电、洗手间和超市",
    cards: [
      { id: "service-parking", title: "古巷停车场" },
      { id: "service-charging", title: "东埕充电站" },
      { id: "service-restroom", title: "墙绘广场洗手间" },
      { id: "service-market", title: "村口便民超市" }
    ]
  },
  mural: {
    title: "墙绘打卡",
    subtitle: "打卡导航、晒图和留言反馈",
    cards: [
      { id: "mural-rice-field", title: "稻田墙绘" },
      { id: "mural-old-lane", title: "古厝彩绘巷" },
      { id: "mural-family", title: "亲子上色墙" }
    ]
  }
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
    title: "",
    subtitle: "",
    cards: []
  },

  onLoad(options) {
    var type = options.type || 'food';
    var content = CONTENT[type] || CONTENT.food;
    this.setData(content);

    // 从云数据库加载最新内容
    var collection = TYPE_TO_COLLECTION[type];
    if (collection) {
      var that = this;
      db.query(collection, { where: { status: 'active' }, orderBy: 'sort asc' }).then(function(data) {
        if (data && data.length > 0) {
          var cards = data.map(function(item) {
            return {
              id: item.id || item._id,
              title: item.title || item.name,
              images: item.images || []
            };
          });
          that.setData({
            cards: cards,
            title: content.title,
            subtitle: content.subtitle
          });
        }
      }).catch(function() {});
    }
  },

  onOpenDetail(event) {
    wx.navigateTo({
      url: "/pages/detail/detail?id=" + event.currentTarget.dataset.id
    });
  }
});
