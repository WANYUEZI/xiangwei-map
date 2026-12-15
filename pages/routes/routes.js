const db = require('../../utils/cloud-db.js');

Page({
  data: {
    routes: []
  },

  onShow() {
    var that = this;
    // 从云数据库加载路线
    db.query('content_routes', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then(function (cloudData) {
        if (!cloudData || cloudData.length === 0) {
          // 云数据为空：清空列表，不显示写死内容
          that.setData({ routes: [] });
          return;
        }
        var routes = cloudData.map(function (item) {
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
        db.query('routes_used')
          .then(function (usedList) {
            routes = routes.map(function (route) {
              route.used = usedList.some(function (u) {
                return u.routeId === route.id;
              });
              return route;
            });
            that.setData({ routes: routes });
          })
          .catch(function () {
            that.setData({ routes: routes });
          });
      })
      .catch(function () {
        that.setData({ routes: [] });
      });
  },

  onUseRoute(event) {
    var that = this;
    var id = event.currentTarget.dataset.id;
    var route = this.data.routes.find(function (item) {
      return item.id === id;
    });
    if (!route || route.used) {
      return;
    }

    db.query('routes_used', { where: { routeId: id } }).then(function (list) {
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
      })
        .then(function () {
          var routes = that.data.routes.map(function (item) {
            return item.id === id ? Object.assign({}, item, { used: true }) : item;
          });
          that.setData({ routes: routes });
          wx.showToast({ title: '已加入我的路线', icon: 'success' });
        })
        .catch(function () {
          wx.showToast({ title: '添加失败', icon: 'none' });
        });
    });
  }
});
