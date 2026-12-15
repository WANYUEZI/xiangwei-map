const db = require('../../utils/cloud-db.js');

Page({
  data: {
    activityId: '',
    title: '',
    remain: '',
    date: '2026-05-10',
    timeSlotIndex: 0,
    timeSlots: ['09:00-11:00', '14:00-16:00', '16:30-18:30'],
    people: 1,
    contact: '',
    phone: '',
    note: ''
  },

  onLoad(options) {
    this.setData({
      activityId: options.id || '',
      title: decodeURIComponent(options.title || '活动预约'),
      remain: decodeURIComponent(options.remain || '')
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
    if (!this.data.contact || !this.data.contact.trim()) {
      wx.showToast({ title: '请填写联系人', icon: 'none' });
      return;
    }
    if (!/^\d{11}$/.test(this.data.phone) || this.data.phone[0] !== '1') {
      wx.showToast({ title: '请填写正确手机号', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '提交中...' });

    db.callFunc('addBooking', {
      activityId: this.data.activityId,
      title: this.data.title,
      date: this.data.date,
      timeSlot: this.data.timeSlots[this.data.timeSlotIndex],
      people: this.data.people,
      contact: this.data.contact,
      phone: this.data.phone,
      note: this.data.note
    })
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '预约提交成功', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 1000);
      })
      .catch((err) => {
        wx.hideLoading();
        wx.showToast({ title: err.msg || '提交失败', icon: 'none' });
      });
  }
});
