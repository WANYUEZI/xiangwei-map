const db = require('../../utils/cloud-db.js');

Page({
  data: {
    routes: []
  },

  onShow() {
    db.query('routes_used', { orderBy: 'createTime desc' }).then((list) => {
      const routes = list.map((item) => ({
        id: item._id,
        routeId: item.routeId,
        title: item.title,
        duration: item.duration,
        status: item.status || '已使用'
      }));
      this.setData({ routes: routes });
    });
  },

  onRemoveTap(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '确认移除',
      content: '确定要移除这条路线吗？',
      success: (res) => {
        if (res.confirm) {
          db.remove('routes_used', id)
            .then(() => {
              wx.showToast({ title: '路线已移除', icon: 'success' });
              var routes = this.data.routes.filter(function (item) {
                return item.id !== id;
              });
              this.setData({ routes: routes });
            })
            .catch(() => {
              wx.showToast({ title: '移除失败', icon: 'none' });
            });
        }
      }
    });
  }
});
