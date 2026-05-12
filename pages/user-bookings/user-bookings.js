Page({
  data: {
    bookings: []
  },

  onShow() {
    const bookings = wx.getStorageSync("myBookings") || [];
    this.setData({ bookings });
  },

  onCancelTap(event) {
    const id = event.currentTarget.dataset.id;
    const bookings = this.data.bookings.map((item) => item.id === id ? { ...item, status: "已取消", canceled: true } : item);
    this.setData({ bookings });

    setTimeout(() => {
      const nextBookings = this.data.bookings.slice();
      const index = nextBookings.findIndex((item) => item.id === id);
      if (index >= 0) {
        nextBookings.splice(index, 1);
      }
      wx.setStorageSync("myBookings", nextBookings);
      this.setData({ bookings: nextBookings });
      wx.showToast({
        title: "预约已取消",
        icon: "none"
      });
    }, 450);
  }
});
