// pages/ad/ad.js
const db = require('../../utils/cloud-db.js');

Page({
  data: {
    // 自动跳过（时长从云数据库 settings 读取，默认 3 秒）
    skipDuration: 3,
    autoSkipCount: 3,
    autoSkipTimer: null,

    // 直播信息（从云数据库读取）
    liveEvent: null,        // 当前/即将开始的直播记录
    liveStatus: 'none',     // none | upcoming | live | ended
    liveCountdown: '',       // 直播倒计时（距开始）
    liveTimer: null,

    // 视频号信息
    finderUserName: 'sphOrtG7JUWPiJs',  // 视频号唯一ID
  },

  onLoad() {
    this.fetchSettings();
    this.fetchLiveEvent();
  },

  onShow() {
    this.fetchLiveEvent();
  },

  onUnload() {
    this.clearTimers();
  },

  onHide() {
    this.clearTimers();
  },

  // ==================== 直播信息 ====================

  fetchLiveEvent() {
    const now = new Date();
    db.query('live_events', {
      where: {
        enabled: true,
        endTime: db._.gt(now.toISOString())
      },
      orderBy: 'liveTime asc',
      limit: 10
    }).then(list => {
      if (!list || list.length === 0) {
        this.setData({ liveEvent: null, liveStatus: 'none' });
        return;
      }
      const liveNow = list.find(item => {
        const start = new Date(item.liveTime);
        const end = new Date(item.endTime);
        return start <= now && now <= end;
      });
      const upcoming = list.find(item => {
        const start = new Date(item.liveTime);
        return start > now;
      });
      const target = liveNow || upcoming;
      if (!target) {
        this.setData({ liveEvent: null, liveStatus: 'none' });
        return;
      }
      const status = liveNow ? 'live' : 'upcoming';
      this.setData({ liveEvent: target, liveStatus: status });
      this.startLiveCountdown(target, status);
    }).catch(err => {
      console.error('[ad] 读取直播信息失败:', err);
      this.setData({ liveEvent: null, liveStatus: 'none' });
    });
  },

  startLiveCountdown(event, status) {
    this.clearLiveTimer();
    const update = () => {
      const now = new Date();
      const start = new Date(event.liveTime);
      const end = new Date(event.endTime);
      if (status === 'live') {
        const diff = end - now;
        if (diff <= 0) {
          this.setData({ liveStatus: 'ended', liveCountdown: '' });
          this.clearLiveTimer();
          this.fetchLiveEvent();
          return;
        }
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        this.setData({
          liveCountdown: `直播中 ${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
        });
      } else {
        const diff = start - now;
        if (diff <= 0) {
          this.setData({ liveStatus: 'live' });
          this.startLiveCountdown(event, 'live');
          return;
        }
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        this.setData({
          liveCountdown: `距开始 ${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
        });
      }
    };
    update();
    const timer = setInterval(update, 1000);
    this.setData({ liveTimer: timer });
  },

  clearLiveTimer() {
    if (this.data.liveTimer) {
      clearInterval(this.data.liveTimer);
      this.setData({ liveTimer: null });
    }
  },

  // ==================== 开屏设置（跳过时长等） ====================

  fetchSettings() {
    db.query('settings', { where: { key: 'ad_config' } }).then(list => {
      const cfg = (list && list.length > 0) ? list[0] : null;
      const duration = (cfg && cfg.skipDuration) ? cfg.skipDuration : 3;
      this.setData({ skipDuration: duration });
      this.startAutoSkip();
    }).catch(err => {
      console.error('[ad] 读取开屏设置失败，使用默认值:', err);
      this.startAutoSkip();
    });
  },

  // ==================== 自动跳过 ====================

  startAutoSkip() {
    this.clearAutoSkip();
    const duration = this.data.skipDuration || 3;
    this.setData({ autoSkipCount: duration });
    const timer = setInterval(() => {
      const next = this.data.autoSkipCount - 1;
      if (next <= 0) {
        this.clearAutoSkip();
        wx.switchTab({ url: '/pages/home/home' });
        return;
      }
      this.setData({ autoSkipCount: next });
    }, 1000);
    this.setData({ autoSkipTimer: timer });
  },

  clearAutoSkip() {
    if (this.data.autoSkipTimer) {
      clearInterval(this.data.autoSkipTimer);
      this.setData({ autoSkipTimer: null });
    }
  },

  clearTimers() {
    this.clearLiveTimer();
    this.clearAutoSkip();
  },

  // ==================== 点击跳转 ====================

  onLiveTagTap() {
    this.clearAutoSkip();
    const { liveEvent, liveStatus } = this.data;
    if (liveStatus === 'none') {
      this.openFinderHome();
      return;
    }
    if (liveStatus === 'live' && liveEvent.eventId) {
      this.openLiveRoom(liveEvent.eventId);
    } else if (liveStatus === 'upcoming' && liveEvent.feedId) {
      this.openFinderFeed(liveEvent.feedId);
    } else {
      this.openFinderHome();
    }
  },

  openLiveRoom(eventId) {
    wx.openChannelsActivity({
      finderUserName: this.data.finderUserName,
      eventId: eventId,
      success: () => console.log('[ad] 跳转直播间成功'),
      fail: (err) => {
        console.error('[ad] 跳转直播间失败:', err);
        this.openFinderHome();
      }
    });
  },

  openFinderFeed(feedId) {
    wx.openChannelsActivity({
      finderUserName: this.data.finderUserName,
      feedId: feedId,
      success: () => console.log('[ad] 跳转视频动态成功'),
      fail: (err) => {
        console.error('[ad] 跳转视频动态失败:', err);
        this.openFinderHome();
      }
    });
  },

  openFinderHome() {
    wx.openChannelsActivity({
      finderUserName: this.data.finderUserName,
      success: () => console.log('[ad] 跳转视频号主页成功'),
      fail: (err) => {
        console.error('[ad] 跳转视频号主页失败:', err);
        wx.showToast({ title: '跳转失败，请稍后重试', icon: 'none' });
      }
    });
  },

  // ==================== 页面跳转 ====================

  onPosterTap() {
    this.clearAutoSkip();
    wx.switchTab({ url: '/pages/home/home' });
  },

  onSkipTap() {
    this.clearAutoSkip();
    wx.switchTab({ url: '/pages/home/home' });
  },

  onShareAppMessage() {
    return {
      title: '乡味地图 - 本地游 & 农产品',
      path: '/pages/ad/ad'
    };
  }
});
