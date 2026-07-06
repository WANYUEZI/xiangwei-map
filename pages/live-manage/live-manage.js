// pages/live-manage/live-manage.js
const db = require('../../utils/cloud-db.js');

Page({
  data: {
    list: [],        // 直播列表
    loading: true,

    // 开屏广告设置
    adSkipDuration: 3,     // 跳过时长（秒）
    adSettingId: '',       // settings 文档 _id（已存在则更新）
    savingSetting: false,
  },

  onShow() {
    this.loadList();
    this.loadAdSetting();
  },

  // ==================== 开屏广告设置 ====================

  loadAdSetting() {
    db.query('settings', { where: { key: 'ad_config' } }).then(list => {
      if (list && list.length > 0) {
        const cfg = list[0];
        this.setData({
          adSkipDuration: cfg.skipDuration || 3,
          adSettingId: cfg._id || ''
        });
      } else {
        this.setData({ adSkipDuration: 3, adSettingId: '' });
      }
    }).catch(err => {
      console.error('[live-manage] 读取开屏设置失败:', err);
    });
  },

  onSkipDurationChange(e) {
    this.setData({ adSkipDuration: e.detail.value });
  },

  onSaveSetting() {
    if (this.data.savingSetting) return;
    const duration = this.data.adSkipDuration;
    this.setData({ savingSetting: true });
    wx.showLoading({ title: '保存中...' });

    const payload = { key: 'ad_config', skipDuration: duration, updateTime: new Date() };

    const done = () => {
      wx.hideLoading();
      this.setData({ savingSetting: false });
      wx.showToast({ title: '已保存', icon: 'success' });
    };

    const fail = (err) => {
      wx.hideLoading();
      this.setData({ savingSetting: false });
      console.error('[live-manage] 保存开屏设置失败:', err);
      wx.showToast({ title: '保存失败', icon: 'none' });
    };

    if (this.data.adSettingId) {
      db.update('settings', this.data.adSettingId, payload).then(done).catch(fail);
    } else {
      db.add('settings', Object.assign({}, payload, { createTime: new Date() }))
        .then(id => { this.setData({ adSettingId: id }); done(); })
        .catch(fail);
    }
  },

  // ==================== 加载列表 ====================

  loadList() {
    this.setData({ loading: true });
    db.query('live_events', {
      orderBy: 'liveTime desc',
    }).then(list => {
      // 格式化时间显示
      const formatted = (list || []).map(item => ({
        ...item,
        liveTimeStr: this.formatDate(item.liveTime),
        endTimeStr: this.formatDate(item.endTime),
      }));
      this.setData({ list: formatted, loading: false });
    }).catch(err => {
      console.error('[live-manage] 加载失败:', err);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    });
  },

  formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = n => n.toString().padStart(2, '0');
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
    db.remove('live_events', id).then(() => {
      wx.hideLoading();
      wx.showToast({ title: '已删除', icon: 'success' });
      this.loadList();
    }).catch(err => {
      wx.hideLoading();
      console.error('[live-manage] 删除失败:', err);
      wx.showToast({ title: '删除失败', icon: 'none' });
    });
  },

  // ==================== 状态切换 ====================

  onToggleTap(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.list.find(i => i._id === id);
    if (!item) return;
    const newVal = !item.enabled;
    db.update('live_events', id, { enabled: newVal }).then(() => {
      this.loadList();
    }).catch(err => {
      console.error('[live-manage] 更新状态失败:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },
});
