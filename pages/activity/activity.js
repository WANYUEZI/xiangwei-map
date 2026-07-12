const db = require('../../utils/cloud-db.js');

// 硬编码默认数据
const DEFAULT_ACTIVITIES = [
  { id: "paint", title: "亲子墙绘上色", time: "周六 10:00", remain: "剩余 8 位", intro: "适合亲子家庭参与，现场提供颜料、围裙和老师指导。", used: false },
  { id: "study", title: "农田沉浸研学", time: "周日 14:30", remain: "剩余 12 位", intro: "体验农田劳作，了解农耕文化。", used: false }
];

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
    activities: DEFAULT_ACTIVITIES,
    selectedPeople: 2
  },

  onLoad(options) {
    var activityId = options.id || 'paint';
    var that = this;

    // 从云数据库加载活动（从 content_murals 集合）
    db.query('content_murals', { where: { status: 'active' }, orderBy: 'sort asc' }).then(function(data) {
      if (data && data.length > 0) {
        var myBookings = wx.getStorageSync("myBookings") || [];
        var activities = data.map(function(item) {
          return {
            id: item.id || item._id,
            title: item.title || item.name,
            time: item.time || '',
            remain: item.remain || '',
            intro: item.desc || item.intro || '',
            used: myBookings.some(function(b) { return b.id === (item.id || item._id); })
          };
        });
        var current = activities.find(function(a) { return a.id === activityId; }) || activities[0] || that.data.activity;
        that.setData({ activities: activities, activity: current });
      }
    }).catch(function() {});
  },

  onShow() {
    var myBookings = wx.getStorageSync("myBookings") || [];
    var activities = this.data.activities.map(function(activity) {
      return Object.assign({}, activity, {
        used: myBookings.some(function(item) { return item.id === activity.id; })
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
    var id = event.currentTarget.dataset.id || this.data.activity.id;
    var activity = this.data.activities.find(function(item) { return item.id === id; }) || this.data.activity;
    if (activity.used) {
      return;
    }
    wx.navigateTo({
      url: "/pages/booking-form/booking-form?id=" + activity.id + "&title=" + encodeURIComponent(activity.title) + "&remain=" + encodeURIComponent(activity.remain)
    });
  }
});
