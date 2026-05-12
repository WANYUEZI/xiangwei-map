Page({
  data: {
    activity: {
      id: "paint",
      title: "亲子墙绘上色",
      time: "周六 10:00",
      remain: "剩余 8 位",
      intro: "适合亲子家庭参与，现场提供颜料、围裙和老师指导。",
      used: false
    },
    activities: [
      { id: "paint", title: "亲子墙绘上色", time: "周六 10:00", remain: "剩余 8 位", used: false },
      { id: "study", title: "农田沉浸研学", time: "周日 14:30", remain: "剩余 12 位", used: false }
    ],
    selectedPeople: 2
  },

  onShow() {
    const myBookings = wx.getStorageSync("myBookings") || [];
    const activities = this.data.activities.map((activity) => ({
      ...activity,
      used: myBookings.some((item) => item.id === activity.id)
    }));
    this.setData({ activities });
  },

  onPeopleChange(event) {
    this.setData({
      selectedPeople: event.detail.value
    });
  },

  onSubmitTap(event) {
    const id = event.currentTarget.dataset.id || this.data.activity.id;
    const activity = this.data.activities.find((item) => item.id === id) || this.data.activity;
    if (activity.used) {
      return;
    }
    wx.navigateTo({
      url: "/pages/booking-form/booking-form?id=" + activity.id + "&title=" + encodeURIComponent(activity.title) + "&remain=" + encodeURIComponent(activity.remain)
    });
  }
});
