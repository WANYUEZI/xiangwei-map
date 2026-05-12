Page({
  data: {
    reviewTarget: "",
    reviewText: "",
    selectedScore: "4.8",
    defaultReviews: [
      { target: "阿婆粿条汤", score: "4.8", starFills: ["100%", "100%", "100%", "100%", "80%"], text: "汤底清甜，适合早餐。" },
      { target: "山地番薯", score: "4.7", starFills: ["100%", "100%", "100%", "100%", "70%"], text: "直播介绍很清楚，适合作伴手礼。" }
    ],
    reviews: []
  },

  onShow() {
    const savedReviews = wx.getStorageSync("myReviews") || [];
    this.setData({
      reviews: this.data.defaultReviews.concat(savedReviews)
    });
  },

  onTargetInput(event) {
    this.setData({ reviewTarget: event.detail.value });
  },

  onTextInput(event) {
    this.setData({ reviewText: event.detail.value });
  },

  onScoreTap(event) {
    this.setData({ selectedScore: event.currentTarget.dataset.score });
  },

  onSubmitReview() {
    if (!this.data.reviewTarget || !this.data.reviewText) {
      wx.showToast({
        title: "请填写评价内容",
        icon: "none"
      });
      return;
    }

    const review = {
      target: this.data.reviewTarget,
      score: this.data.selectedScore,
      starFills: this.data.selectedScore === "4.8"
        ? ["100%", "100%", "100%", "100%", "80%"]
        : ["100%", "100%", "100%", "100%", "70%"],
      text: this.data.reviewText
    };
    const myReviews = wx.getStorageSync("myReviews") || [];
    myReviews.push(review);
    wx.setStorageSync("myReviews", myReviews);
    this.setData({
      reviews: this.data.defaultReviews.concat(myReviews),
      reviewTarget: "",
      reviewText: ""
    });
    wx.showToast({
      title: "评价已提交",
      icon: "none"
    });
  }
});
