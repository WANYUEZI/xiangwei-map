const db = require('../../utils/cloud-db.js');

Page({
  data: {
    routes: [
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
    ]
  },

  onShow() {
    db.query('routes_used').then(list => {
      const routes = this.data.routes.map(route => {
        return Object.assign({}, route, {
          used: list.some(item => item.routeId === route.id)
        });
      });
      this.setData({ routes: routes });
    });
  },

  onUseRoute(event) {
    const id = event.currentTarget.dataset.id;
    const route = this.data.routes.find(item => item.id === id);
    if (!route || route.used) {
      return;
    }

    db.query('routes_used', { where: { routeId: id } }).then(list => {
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
      }).then(() => {
        const routes = this.data.routes.map(item => {
          return item.id === id ? Object.assign({}, item, { used: true }) : item;
        });
        this.setData({ routes: routes });
        wx.showToast({ title: '已加入我的路线', icon: 'success' });
      }).catch(() => {
        wx.showToast({ title: '添加失败', icon: 'none' });
      });
    });
  }
});
