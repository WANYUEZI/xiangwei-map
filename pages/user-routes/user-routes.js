Page({
  data: {
    routes: []
  },

  onShow() {
    const routes = wx.getStorageSync("myRoutes") || [];
    this.setData({ routes });
  },

  onRemoveTap(event) {
    const id = event.currentTarget.dataset.id;
    const index = this.data.routes.findIndex((item) => item.id === id);
    if (index < 0) {
      return;
    }

    const routes = this.data.routes.slice();
    routes.splice(index, 1);
    wx.setStorageSync("myRoutes", routes);
    this.setData({ routes });
    wx.showToast({
      title: "路线已移除",
      icon: "none"
    });
  }
});
