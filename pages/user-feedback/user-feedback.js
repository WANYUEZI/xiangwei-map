Page({
  data: {
    content: ""
  },

  onInput(event) {
    this.setData({
      content: event.detail.value
    });
  },

  onSubmitTap() {
    wx.showToast({
      title: this.data.content ? "反馈已提交" : "请先填写反馈",
      icon: "none"
    });
  }
});
