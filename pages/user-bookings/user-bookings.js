const db = require('../../utils/cloud-db.js');

Page({
  data: {
    bookings: []
  },

  onShow() {
    this.loadBookings();
  },

  loadBookings() {
    db.query('bookings', { orderBy: 'createTime desc' }).then((list) => {
      const bookings = list.map((item) => ({
        _id: item._id,
        id: item.activityId || '',
        title: item.title,
        time: (item.date || '') + ' ' + (item.timeSlot || ''),
        status: item.status || '待参加',
        people: item.people,
        contact: item.contact,
        phone: item.phone,
        note: item.note
      }));
      this.setData({ bookings });
    });
  },

  onCancelTap(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '确认取消',
      content: '确定要取消这个预约吗？',
      success: (res) => {
        if (res.confirm) {
          db.remove('bookings', id)
            .then(() => {
              wx.showToast({ title: '预约已取消', icon: 'success' });
              this.loadBookings();
            })
            .catch(() => {
              wx.showToast({ title: '取消失败', icon: 'none' });
            });
        }
      }
    });
  }
});
