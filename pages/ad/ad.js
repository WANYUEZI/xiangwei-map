// pages/ad/ad.js
// 开屏广告页 — 支持多种开屏模式：海报/问卷弹窗/文字开屏/直播预告
const db = require('../../utils/cloud-db.js');

Page({
  data: {
    // 自动跳过
    skipDuration: 3,
    autoSkipCount: 3,
    autoSkipTimer: null,
    allowSkip: true,
    showForAdmin: true,

    // 直播信息
    liveEvent: null,
    liveStatus: 'none',
    liveCountdown: '',
    liveTimer: null,
    finderUserName: 'sphOrtG7JUWPiJs',

    // 开屏模式配置
    adMode: 'poster', // poster | survey | text | live
    adText: '欢迎来到乡味地图',
    adTextColor: '#ffffff',
    adTextSize: 48,
    surveyId: '',
    surveyPrompt: '点击参与问卷调查',
    // 直播预告模式
    liveModeEventId: '', // 选中的直播事件 _id
    liveModeData: null, // 加载的直播事件数据
    livePrompt: '点击观看直播',
    animation: 'fade', // fade | slide | zoom | none
    bgColor: '#2f6b4f',
    animClass: '', // 动画 CSS class
    posterError: false // 海报图片加载失败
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

  // ==================== 开屏设置 ====================

  isAdminUser() {
    const loginState = wx.getStorageSync('loginState') || {};
    return !!loginState.isAdmin;
  },

  fetchSettings() {
    db.query('settings', { where: { key: 'ad_config' } })
      .then((list) => {
        const cfg = list && list.length > 0 ? list[0] : null;
        const showForAdmin = cfg ? cfg.showForAdmin !== false : true;
        if (!showForAdmin && this.isAdminUser()) {
          wx.switchTab({ url: '/pages/home/home' });
          return;
        }
        if (cfg) {
          var adMode = cfg.adMode || 'poster';
          var animation = cfg.animation || 'fade';
          this.setData({
            skipDuration: cfg.skipDuration || 3,
            allowSkip: cfg.allowSkip !== false,
            showForAdmin: showForAdmin,
            adMode: adMode,
            adText: cfg.adText || '欢迎来到乡味地图',
            adTextColor: cfg.adTextColor || '#ffffff',
            adTextSize: cfg.adTextSize || 48,
            surveyId: cfg.surveyId || '',
            surveyPrompt: cfg.surveyPrompt || '点击参与问卷调查',
            animation: animation,
            bgColor: cfg.bgColor || '#2f6b4f',
            liveModeEventId: cfg.liveEventId || '',
            livePrompt: cfg.livePrompt || '点击观看直播'
          });
          // 如果是直播预告模式，加载选中的直播事件
          if (adMode === 'live' && cfg.liveEventId) {
            this.fetchLiveModeEvent(cfg.liveEventId);
          }
        }
        // 设置动画 class
        var animMap = { fade: 'anim-fade-in', slide: 'anim-slide-up', zoom: 'anim-zoom-in', none: '' };
        this.setData({ animClass: animMap[this.data.animation] || 'anim-fade-in' });
        this.startAutoSkip();
      })
      .catch(() => {
        this.setData({ animClass: 'anim-fade-in' });
        this.startAutoSkip();
      });
  },

  // ==================== 直播预告模式：加载选中的直播事件 ====================

  fetchLiveModeEvent(eventId) {
    db.getById('live_events', eventId)
      .then((record) => {
        if (record) {
          this.setData({ liveModeData: record });
        }
      })
      .catch(() => {
        this.setData({ liveModeData: null });
      });
  },

  // 点击直播预告卡片 → 跳转视频号
  onLiveCardTap() {
    var data = this.data.liveModeData;
    if (!data) {
      wx.showToast({ title: '直播信息加载中', icon: 'none' });
      return;
    }
    this.clearAutoSkip();
    var finderUserName = data.finderUserName || this.data.finderUserName;
    if (data.eventId) {
      wx.openChannelsActivity({
        finderUserName: finderUserName,
        eventId: data.eventId,
        fail: () => {
          if (data.feedId) {
            this.openFinderFeed(data.feedId, finderUserName);
          } else {
            this.openFinderHome(finderUserName);
          }
        }
      });
    } else if (data.feedId) {
      this.openFinderFeed(data.feedId, finderUserName);
    } else {
      this.openFinderHome(finderUserName);
    }
  },

  // ==================== 直播信息（海报模式用） ====================

  fetchLiveEvent() {
    const now = new Date();
    // 查询所有启用的直播（不在数据库层做 endTime 过滤，避免时区不一致）
    db.query('live_events', {
      where: {
        enabled: true
      },
      orderBy: 'liveTime asc',
      limit: 20
    })
      .then((list) => {
        if (!list || list.length === 0) {
          this.setData({ liveEvent: null, liveStatus: 'none' });
          return;
        }
        // 客户端过滤：只保留未结束的直播
        var validList = list.filter(function (item) {
          if (!item.endTime) return true;
          var end = new Date(item.endTime);
          return end > now;
        });
        if (validList.length === 0) {
          this.setData({ liveEvent: null, liveStatus: 'none' });
          return;
        }
        const liveNow = validList.find((item) => {
          const start = new Date(item.liveTime);
          const end = new Date(item.endTime);
          return start <= now && now <= end;
        });
        const upcoming = validList.find((item) => {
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
      })
      .catch(() => {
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

  // 点击问卷卡片 → 跳转到问卷填写页
  onSurveyCardTap() {
    if (!this.data.surveyId) {
      wx.showToast({ title: '暂无可用问卷', icon: 'none' });
      return;
    }
    this.clearAutoSkip();
    wx.navigateTo({
      url: '/pages/survey-answer/survey-answer?id=' + this.data.surveyId
    });
  },

  // 点击直播标签 → 跳转视频号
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

  openLiveRoom(eventId, finderUserName) {
    wx.openChannelsActivity({
      finderUserName: finderUserName || this.data.finderUserName,
      eventId: eventId,
      success: () => console.log('[ad] 跳转直播间成功'),
      fail: () => {
        this.openFinderHome(finderUserName);
      }
    });
  },

  openFinderFeed(feedId, finderUserName) {
    wx.openChannelsActivity({
      finderUserName: finderUserName || this.data.finderUserName,
      feedId: feedId,
      success: () => console.log('[ad] 跳转视频动态成功'),
      fail: () => {
        this.openFinderHome(finderUserName);
      }
    });
  },

  openFinderHome(finderUserName) {
    wx.openChannelsActivity({
      finderUserName: finderUserName || this.data.finderUserName,
      success: () => console.log('[ad] 跳转视频号主页成功'),
      fail: () => {
        wx.showToast({ title: '跳转失败，请稍后重试', icon: 'none' });
      }
    });
  },

  // ==================== 页面跳转 ====================

  onPosterTap() {
    this.clearAutoSkip();
    wx.switchTab({ url: '/pages/home/home' });
  },

  onPosterError() {
    this.setData({ posterError: true });
  },

  onSkipTap() {
    if (!this.data.allowSkip) return;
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
