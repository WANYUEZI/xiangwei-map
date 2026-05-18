Page({
  data: {
    countdown: 3
  },
  onLoad() {
    this.startCountdown();
  },
  onUnload() {
    this.clearCountdown();
  },
  onHide() {
    this.clearCountdown();
  },
  startCountdown() {
    this.clearCountdown();
    this.timer = setInterval(() => {
      const next = this.data.countdown - 1;
      if (next <= 0) {
        this.setData({ countdown: 0 });
        this.goHome();
        return;
      }
      this.setData({ countdown: next });
    }, 1000);
  },
  clearCountdown() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  },
  onSkipTap() {
    this.goHome();
  },
  goHome() {
    this.clearCountdown();
    wx.reLaunch({
      url: "/pages/home/home"
    });
  }
});