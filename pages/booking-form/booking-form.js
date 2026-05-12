Page({
  data: {
    activityId: "",
    title: "",
    remain: "",
    date: "2026-05-10",
    timeSlotIndex: 0,
    timeSlots: ["09:00-11:00", "14:00-16:00", "16:30-18:30"],
    people: 1,
    contact: "",
    phone: "",
    note: ""
  },

  onLoad(options) {
    this.setData({
      activityId: options.id || "",
      title: decodeURIComponent(options.title || "活动预约"),
      remain: decodeURIComponent(options.remain || "")
    });
  },

  onPeopleDecrease() {
    const next = this.data.people - 1;
    this.setData({
      people: next < 0 ? 0 : next
    });
  },

  onPeopleIncrease() {
    this.setData({
      people: this.data.people + 1
    });
  },

  onDateChange(event) {
    this.setData({ date: event.detail.value });
  },

  onTimeChange(event) {
    this.setData({ timeSlotIndex: Number(event.detail.value) });
  },

  onContactInput(event) {
    this.setData({ contact: event.detail.value });
  },

  onPhoneInput(event) {
    this.setData({ phone: event.detail.value });
  },

  onNoteInput(event) {
    this.setData({ note: event.detail.value });
  },

  onSubmitTap() {
    if (!this.data.contact || !/^1\\d{10}$/.test(this.data.phone)) {
      wx.showToast({
        title: "请填写正确手机号",
        icon: "none"
      });
      return;
    }

    const myBookings = wx.getStorageSync("myBookings") || [];
    const nextBookings = myBookings.filter((item) => item.id !== this.data.activityId);
    nextBookings.push({
      id: this.data.activityId,
      title: this.data.title,
      time: this.data.date + " " + this.data.timeSlots[this.data.timeSlotIndex],
      status: "待参加",
      people: this.data.people,
      contact: this.data.contact,
      phone: this.data.phone,
      note: this.data.note
    });
    wx.setStorageSync("myBookings", nextBookings);

    wx.showToast({
      title: "预约提交成功",
      icon: "none"
    });

    setTimeout(() => {
      wx.navigateBack();
    }, 500);
  }
});
