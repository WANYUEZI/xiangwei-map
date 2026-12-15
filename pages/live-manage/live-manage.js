// pages/live-manage/live-manage.js
// 开屏管理 — 直播预告 + 开屏模式配置（海报/问卷/文字）+ 跳过时长
const db = require('../../utils/cloud-db.js');

Page({
  data: {
    list: [],
    loading: true,

    // 开屏设置
    adSkipDuration: 3,
    adSettingId: '',
    savingSetting: false,
    allowSkip: true,
    showForAdmin: true,

    // 开屏模式
    adMode: 'poster', // poster | survey | text | live
    adModeIndex: 0, // picker index
    adModeOptions: ['海报模式', '问卷弹窗', '文字开屏', '直播预告'],
    adModeValues: ['poster', 'survey', 'text', 'live'],

    // 问卷模式
    surveyList: [], // 问卷列表 [{_id, title}]
    surveyIndex: 0,
    surveyId: '',
    surveyPrompt: '点击参与问卷调查',

    // 文字模式
    adText: '欢迎来到乡味地图',
    adTextColor: '#ffffff',
    adTextSize: 48,

    // 直播预告模式
    liveEventId: '', // 选中的直播事件 _id
    liveEventIndex: 0,
    livePrompt: '点击观看直播',

    // 动画效果
    animationIndex: 0,
    animationOptions: ['淡入', '滑动', '缩放', '无动画'],
    animationValues: ['fade', 'slide', 'zoom', 'none'],
    animation: 'fade',

    // 背景色
    bgColor: '#2f6b4f'
  },

  onShow() {
    this.loadList();
    this.loadAdSetting();
    this.loadSurveyList();
  },

  // ==================== 开屏设置 ====================

  loadAdSetting() {
    db.query('settings', { where: { key: 'ad_config' } })
      .then((list) => {
        if (list && list.length > 0) {
          const cfg = list[0];
          var adMode = cfg.adMode || 'poster';
          var animation = cfg.animation || 'fade';
          this.setData({
            adSkipDuration: cfg.skipDuration || 3,
            allowSkip: cfg.allowSkip !== false,
            showForAdmin: cfg.showForAdmin !== false,
            adSettingId: cfg._id || '',
            adMode: adMode,
            adModeIndex: this.data.adModeValues.indexOf(adMode),
            surveyId: cfg.surveyId || '',
            surveyPrompt: cfg.surveyPrompt || '点击参与问卷调查',
            adText: cfg.adText || '欢迎来到乡味地图',
            adTextColor: cfg.adTextColor || '#ffffff',
            adTextSize: cfg.adTextSize || 48,
            animation: animation,
            animationIndex: this.data.animationValues.indexOf(animation),
            bgColor: cfg.bgColor || '#2f6b4f',
            liveEventId: cfg.liveEventId || '',
            livePrompt: cfg.livePrompt || '点击观看直播'
          });
          // 同步问卷选择
          this.syncSurveyIndex();
          // 同步直播事件选择
          this.syncLiveEventIndex();
        }
      })
      .catch((err) => {
        console.error('[live-manage] 读取开屏设置失败:', err);
      });
  },

  loadSurveyList() {
    db.query('surveys', { orderBy: 'createTime desc' })
      .then((list) => {
        this.setData({ surveyList: list || [] });
        this.syncSurveyIndex();
      })
      .catch(() => {
        this.setData({ surveyList: [] });
      });
  },

  syncSurveyIndex() {
    if (this.data.surveyList.length > 0 && this.data.surveyId) {
      var idx = this.data.surveyList.findIndex((s) => s._id === this.data.surveyId);
      if (idx >= 0) this.setData({ surveyIndex: idx });
    }
  },

  syncLiveEventIndex() {
    if (this.data.list.length > 0 && this.data.liveEventId) {
      var idx = this.data.list.findIndex(
        function (item) {
          return item._id === this.data.liveEventId;
        }.bind(this)
      );
      if (idx >= 0) this.setData({ liveEventIndex: idx });
    }
  },

  onLiveEventChange(e) {
    var idx = e.detail.value;
    var item = this.data.list[idx];
    this.setData({
      liveEventIndex: idx,
      liveEventId: item ? item._id : ''
    });
  },

  onLivePromptInput(e) {
    this.setData({ livePrompt: e.detail.value });
  },

  onSkipDurationChange(e) {
    this.setData({ adSkipDuration: e.detail.value });
  },

  onAllowSkipChange(e) {
    this.setData({ allowSkip: e.detail.value });
  },

  onShowForAdminChange(e) {
    this.setData({ showForAdmin: e.detail.value });
  },

  onAdModeChange(e) {
    var idx = e.detail.value;
    this.setData({
      adModeIndex: idx,
      adMode: this.data.adModeValues[idx]
    });
  },

  onAnimationChange(e) {
    var idx = e.detail.value;
    this.setData({
      animationIndex: idx,
      animation: this.data.animationValues[idx]
    });
  },

  onSurveyChange(e) {
    var idx = e.detail.value;
    var survey = this.data.surveyList[idx];
    this.setData({
      surveyIndex: idx,
      surveyId: survey ? survey._id : ''
    });
  },

  onSurveyPromptInput(e) {
    this.setData({ surveyPrompt: e.detail.value });
  },

  onAdTextInput(e) {
    this.setData({ adText: e.detail.value });
  },

  onAdTextColorInput(e) {
    this.setData({ adTextColor: e.detail.value });
  },

  onBgColorInput(e) {
    this.setData({ bgColor: e.detail.value });
  },

  onSaveSetting() {
    if (this.data.savingSetting) return;
    this.setData({ savingSetting: true });
    wx.showLoading({ title: '保存中...' });

    var payload = {
      key: 'ad_config',
      skipDuration: this.data.adSkipDuration,
      allowSkip: this.data.allowSkip,
      showForAdmin: this.data.showForAdmin,
      adMode: this.data.adMode,
      surveyId: this.data.adMode === 'survey' ? this.data.surveyId : '',
      surveyPrompt: this.data.surveyPrompt,
      adText: this.data.adText,
      adTextColor: this.data.adTextColor,
      adTextSize: this.data.adTextSize,
      animation: this.data.animation,
      bgColor: this.data.bgColor,
      liveEventId: this.data.adMode === 'live' ? this.data.liveEventId : '',
      livePrompt: this.data.livePrompt,
      updateTime: new Date()
    };

    var done = () => {
      wx.hideLoading();
      this.setData({ savingSetting: false });
      wx.showToast({ title: '已保存', icon: 'success' });
    };

    var fail = (err) => {
      wx.hideLoading();
      this.setData({ savingSetting: false });
      console.error('[live-manage] 保存开屏设置失败:', err);
      wx.showToast({ title: '保存失败', icon: 'none' });
    };

    if (this.data.adSettingId) {
      db.update('settings', this.data.adSettingId, payload).then(done).catch(fail);
    } else {
      db.add('settings', Object.assign({}, payload, { createTime: new Date() }))
        .then((id) => {
          this.setData({ adSettingId: id });
          done();
        })
        .catch(fail);
    }
  },

  // ==================== 加载列表 ====================

  loadList() {
    this.setData({ loading: true });
    db.query('live_events', {
      orderBy: 'liveTime desc'
    })
      .then((list) => {
        const formatted = (list || []).map((item) => ({
          ...item,
          liveTimeStr: this.formatDate(item.liveTime),
          endTimeStr: this.formatDate(item.endTime)
        }));
        this.setData({ list: formatted, loading: false });
        this.syncLiveEventIndex();
      })
      .catch((err) => {
        console.error('[live-manage] 加载失败:', err);
        this.setData({ loading: false });
      });
  },

  formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => n.toString().padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  // ==================== 操作 ====================

  onAddTap() {
    wx.navigateTo({ url: '/pages/live-form/live-form' });
  },

  onItemTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/live-form/live-form?id=${id}` });
  },

  onDeleteTap(e) {
    const id = e.currentTarget.dataset.id;
    const title = e.currentTarget.dataset.title;
    wx.showModal({
      title: '确认删除',
      content: `确定删除「${title}」？`,
      success: (res) => {
        if (res.confirm) {
          this.deleteItem(id);
        }
      }
    });
  },

  deleteItem(id) {
    wx.showLoading({ title: '删除中...' });
    db.remove('live_events', id)
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '已删除', icon: 'success' });
        this.loadList();
      })
      .catch((err) => {
        wx.hideLoading();
        wx.showToast({ title: '删除失败', icon: 'none' });
      });
  },

  onToggleTap(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.list.find((i) => i._id === id);
    if (!item) return;
    const newVal = !item.enabled;
    db.update('live_events', id, { enabled: newVal })
      .then(() => {
        this.loadList();
      })
      .catch((err) => {
        wx.showToast({ title: '操作失败', icon: 'none' });
      });
  }
});
