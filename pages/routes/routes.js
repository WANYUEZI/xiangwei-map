const db = require('../../utils/cloud-db.js');

// 硬编码默认数据（云数据库为空时兜底）
const DEFAULT_ROUTES = [
  {
    id: "route-half-day",
    title: "半日人文古迹游",
    duration: "3.5小时",
    stops: ["蓝田书院（朱熹讲学地）", "凤山寺（乾隆年建）", "硕和村古巷漫步"],
    highlight: "适合第一次到访游客",
    used: false
  },
  {
    id: "route-family",
    title: "亲子研学一日游",
    duration: "5小时",
    stops: ["五房山竹林徒步", "英花村创意墙绘打卡", "硕联糖葱薄饼手作体验"],
    highlight: "适合家庭周末体验",
    used: false
  },
  {
    id: "route-food",
    title: "美食寻味路线",
    duration: "2.5小时",
    stops: ["阿婆粿条汤（清甜骨汤）", "仙美村菜脯传统工艺", "坪埔竹笋/金桔油山货"],
    highlight: "适合吃货深度探访",
    used: false
  },
  {
    id: "route-folk",
    title: "民俗深度体验（正月）",
    duration: "全天",
    stops: ["硕联摆猪羊（省级非遗）", "凤社迎老爷巡游", "英歌舞街头表演"],
    highlight: "2026年正月限定",
    used: false
  }
];

Page({
  data: {
    routes: DEFAULT_ROUTES
  },

  onShow() {
    var that = this;
    // 从云数据库加载路线
    db.query('content_routes', { where: { status: 'active' }, orderBy: ['sort', 'asc'] }).then(function(cloudData) {
      if (cloudData && cloudData.length > 0) {
        var routes = cloudData.map(function(item) {
          return {
            id: item.id || item._id,
            title: item.title,
            duration: item.duration || '',
            stops: item.stops || [],
            highlight: item.highlight || '',
            used: false
          };
        });
        // 查询已使用的路线
        db.query('routes_used').then(function(usedList) {
          routes = routes.map(function(route) {
            route.used = usedList.some(function(u) { return u.routeId === route.id; });
            return route;
          });
          that.setData({ routes: routes });
        }).catch(function() {
          that.setData({ routes: routes });
        });
      } else {
        // 云数据库为空，使用默认数据，但仍检查使用状态
        db.query('routes_used').then(function(usedList) {
          var routes = DEFAULT_ROUTES.map(function(route) {
            route.used = usedList.some(function(u) { return u.routeId === route.id; });
            return route;
          });
          that.setData({ routes: routes });
        }).catch(function() {});
      }
    }).catch(function() {
      // 云数据库不可用，使用默认数据
      db.query('routes_used').then(function(usedList) {
        var routes = DEFAULT_ROUTES.map(function(route) {
          route.used = usedList.some(function(u) { return u.routeId === route.id; });
          return route;
        });
        that.setData({ routes: routes });
      }).catch(function() {});
    });
  },

  onUseRoute(event) {
    var that = this;
    var id = event.currentTarget.dataset.id;
    var route = this.data.routes.find(function(item) { return item.id === id; });
    if (!route || route.used) {
      return;
    }

    db.query('routes_used', { where: { routeId: id } }).then(function(list) {
      if (list.length > 0) {
        wx.showToast({ title: '已在路线中', icon: 'none' });
        return;
      }

      db.add('routes_used', {
        routeId: route.id,
        title: route.title,
        duration: route.duration,
        status: '已使用',
        createTime: new Date()
      }).then(function() {
        var routes = that.data.routes.map(function(item) {
          return item.id === id ? Object.assign({}, item, { used: true }) : item;
        });
        that.setData({ routes: routes });
        wx.showToast({ title: '已加入我的路线', icon: 'success' });
      }).catch(function() {
        wx.showToast({ title: '添加失败', icon: 'none' });
      });
    });
  }
});
