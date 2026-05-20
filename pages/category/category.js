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

Page({
  data: {
    title: "",
    subtitle: "",
    cards: []
  },

  onLoad(options) {
    const content = CONTENT[options.type] || CONTENT.food;
    this.setData(content);
  },

  onOpenDetail(event) {
    wx.navigateTo({
      url: "/pages/detail/detail?id=" + event.currentTarget.dataset.id
    });
  }
});
