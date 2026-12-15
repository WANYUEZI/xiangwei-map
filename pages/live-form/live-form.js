// pages/live-form/live-form.js
const db = require('../../utils/cloud-db.js');

const DEFAULT_FINDER = 'sphOrtG7JUWPiJs';

Page({
  data: {
    isEdit: false,
    id: '',

    // 表单字段
    title: '',
    finderUserName: DEFAULT_FINDER,
    eventId: '',
    feedId: '',
    liveDate: '', // 日期字符串 YYYY-MM-DD
    liveTime: '', // 时间字符串 HH:mm
    endDate: '',
    endTime: '',
    posterTitle: '',
    posterMeta: '',
    enabled: true
  },

  onLoad(opts) {
    if (opts.id) {
      this.setData({ isEdit: true, id: opts.id });
      this.loadRecord(opts.id);
      wx.setNavigationBarTitle({ title: '编辑直播' });
    } else {
      // 新增：默认填充当前日期
      const now = new Date();
      const pad = (n) => n.toString().padStart(2, '0');
      const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      this.setData({
        liveDate: today,
        liveTime: '10:00',
        endDate: today,
        endTime: '12:00'
      });
    }
  },

  // ==================== 加载编辑数据 ====================

  loadRecord(id) {
    wx.showLoading({ title: '加载中...' });
    db.getById('live_events', id)
      .then((record) => {
        wx.hideLoading();
        if (!record) {
          wx.showToast({ title: '记录不存在', icon: 'none' });
          setTimeout(() => wx.navigateBack(), 1000);
          return;
        }
        // 解析 ISO 时间为日期和时间
        const live = this.parseISO(record.liveTime);
        const end = this.parseISO(record.endTime);
        this.setData({
          title: record.title || '',
          finderUserName: record.finderUserName || DEFAULT_FINDER,
          eventId: record.eventId || '',
          feedId: record.feedId || '',
          liveDate: live.date,
          liveTime: live.time,
          endDate: end.date,
          endTime: end.time,
          posterTitle: record.posterTitle || '',
          posterMeta: record.posterMeta || '',
          enabled: record.enabled !== false
        });
      })
      .catch((err) => {
        wx.hideLoading();
        console.error('[live-form] 加载失败:', err);
        wx.showToast({ title: '加载失败', icon: 'none' });
      });
  },

  parseISO(iso) {
    if (!iso) return { date: '', time: '' };
    const d = new Date(iso);
    const pad = (n) => n.toString().padStart(2, '0');
    return {
      date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      time: `${pad(d.getHours())}:${pad(d.getMinutes())}`
    };
  },

  // ==================== 表单输入 ====================

  onTitleInput(e) {
    this.setData({ title: e.detail.value });
  },

  onFinderInput(e) {
    this.setData({ finderUserName: e.detail.value });
  },

  onEventIdInput(e) {
    this.setData({ eventId: e.detail.value });
  },

  onFeedIdInput(e) {
    this.setData({ feedId: e.detail.value });
  },

  onPosterTitleInput(e) {
    this.setData({ posterTitle: e.detail.value });
  },

  onPosterMetaInput(e) {
    this.setData({ posterMeta: e.detail.value });
  },

  onLiveDateChange(e) {
    this.setData({ liveDate: e.detail.value });
  },

  onLiveTimeChange(e) {
    this.setData({ liveTime: e.detail.value });
  },

  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value });
  },

  onEndTimeChange(e) {
    this.setData({ endTime: e.detail.value });
  },

  onEnabledChange(e) {
    this.setData({ enabled: e.detail.value });
  },

  // ==================== 保存 ====================

  onSaveTap() {
    // 校验
    if (!this.data.title.trim()) {
      wx.showToast({ title: '请填写直播标题', icon: 'none' });
      return;
    }
    if (!this.data.liveDate || !this.data.liveTime) {
      wx.showToast({ title: '请选择开始时间', icon: 'none' });
      return;
    }
    if (!this.data.endDate || !this.data.endTime) {
      wx.showToast({ title: '请选择结束时间', icon: 'none' });
      return;
    }

    // 组装 ISO 时间
    const liveISO = this.toISO(this.data.liveDate, this.data.liveTime);
    const endISO = this.toISO(this.data.endDate, this.data.endTime);

    if (new Date(liveISO) >= new Date(endISO)) {
      wx.showToast({ title: '结束时间必须晚于开始时间', icon: 'none' });
      return;
    }

    const data = {
      title: this.data.title.trim(),
      finderUserName: this.data.finderUserName.trim() || DEFAULT_FINDER,
      eventId: this.data.eventId.trim(),
      feedId: this.data.feedId.trim(),
      liveTime: liveISO,
      endTime: endISO,
      posterTitle: this.data.posterTitle.trim(),
      posterMeta: this.data.posterMeta.trim(),
      enabled: this.data.enabled
    };

    wx.showLoading({ title: '保存中...' });

    if (this.data.isEdit) {
      // 编辑模式：更新
      db.update('live_events', this.data.id, data)
        .then(() => {
          wx.hideLoading();
          wx.showToast({ title: '已保存', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 800);
        })
        .catch((err) => {
          wx.hideLoading();
          console.error('[live-form] 更新失败:', err);
          wx.showToast({ title: '保存失败', icon: 'none' });
        });
    } else {
      // 新增模式：添加
      data.createTime = new Date().toISOString();
      db.add('live_events', data)
        .then(() => {
          wx.hideLoading();
          wx.showToast({ title: '已添加', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 800);
        })
        .catch((err) => {
          wx.hideLoading();
          console.error('[live-form] 添加失败:', err);
          wx.showToast({ title: '保存失败', icon: 'none' });
        });
    }
  },

  toISO(dateStr, timeStr) {
    // dateStr: "2026-07-10", timeStr: "10:00"
    // 返回 ISO string（本地时间，不带 Z）
    return `${dateStr}T${timeStr}:00`;
  },

  // ==================== 自动填充 posterMeta ====================

  onAutoMetaTap() {
    if (!this.data.liveDate || !this.data.liveTime) {
      wx.showToast({ title: '请先选择直播开始时间', icon: 'none' });
      return;
    }
    const d = new Date(this.toISO(this.data.liveDate, this.data.liveTime));
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const hour = d.getHours();
    const min = d.getMinutes();
    const meta = `${month}月${day}日 ${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
    this.setData({ posterMeta: meta });
  }
});
