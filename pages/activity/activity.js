const db = require('../../utils/cloud-db.js');

Page({
  data: {
    activity: null,
    activities: [],
    selectedPeople: 2
  },

  onLoad(options) {
    var activityId = options.id;
    var that = this;

    // 从云数据库加载活动（从 content_murals 集合）
    db.query('content_murals', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then(function (data) {
        if (data && data.length > 0) {
          var myBookings = wx.getStorageSync('myBookings') || [];
          var activities = data.map(function (item) {
            return {
              id: item.id || item._id,
              title: item.title || item.name,
              time: item.time || '',
              remain: item.remain || '',
              intro: item.desc || item.intro || '',
              used: myBookings.some(function (b) {
                return b.id === (item.id || item._id);
              })
            };
          });
          var current =
            activities.find(function (a) {
              return a.id === activityId;
            }) || activities[0];
          that.setData({ activities: activities, activity: current });
        } else {
          // 云数据为空：清空列表，不显示写死内容
          that.setData({ activities: [], activity: null });
        }
      })
      .catch(function () {
        that.setData({ activities: [], activity: null });
      });
  },

  onShow() {
    var myBookings = wx.getStorageSync('myBookings') || [];
    var activities = this.data.activities.map(function (activity) {
      return Object.assign({}, activity, {
        used: myBookings.some(function (item) {
          return item.id === activity.id;
        })
      });
    });
    this.setData({ activities: activities });
  },

  onPeopleChange(event) {
    this.setData({
      selectedPeople: event.detail.value
    });
  },

  onSubmitTap(event) {
    var id = event.currentTarget.dataset.id || (this.data.activity && this.data.activity.id);
    var activity =
      this.data.activities.find(function (item) {
        return item.id === id;
      }) || this.data.activity;
    if (!activity || activity.used) {
      return;
    }
    wx.navigateTo({
      url:
        '/pages/booking-form/booking-form?id=' +
        activity.id +
        '&title=' +
        encodeURIComponent(activity.title) +
        '&remain=' +
        encodeURIComponent(activity.remain)
    });
  }
});
