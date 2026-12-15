const db = require('../../utils/cloud-db.js');

Page({
  data: {
    feedbackTypes: [
      { value: 'suggestion', label: '功能建议' },
      { value: 'bug', label: '问题反馈' },
      { value: 'experience', label: '体验评价' },
      { value: 'other', label: '其他' }
    ],
    selectedType: 'suggestion',
    content: '',
    contact: '',
    images: [],
    feedbackList: [],
    showHistory: false
  },

  onShow() {
    this.loadFeedbackHistory();
  },

  loadFeedbackHistory() {
    db.query('feedback', { orderBy: 'createTime desc' }).then((list) => {
      var feedbackList = list.map((item) => ({
        id: item._id,
        type: item.type,
        typeLabel: item.typeLabel,
        content: item.content,
        contact: item.contact,
        images: item.images || [],
        time: this.formatTime(item.createTime),
        status: item.status || '已提交',
        reply: item.reply || ''
      }));
      this.setData({ feedbackList: feedbackList });
    });
  },

  onTypeTap(event) {
    this.setData({
      selectedType: event.currentTarget.dataset.type
    });
  },

  onContentInput(event) {
    this.setData({ content: event.detail.value });
  },

  onContactInput(event) {
    this.setData({ contact: event.detail.value });
  },

  onChooseImage() {
    const remaining = 3 - this.data.images.length;
    if (remaining <= 0) {
      wx.showToast({ title: '最多上传3张图片', icon: 'none' });
      return;
    }

    wx.chooseMedia({
      count: remaining,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const newImages = res.tempFiles.map((file) => file.tempFilePath);
        this.setData({
          images: this.data.images.concat(newImages)
        });
      }
    });
  },

  onDeleteImage(event) {
    const index = event.currentTarget.dataset.index;
    const images = this.data.images;
    images.splice(index, 1);
    this.setData({ images });
  },

  onSubmitTap() {
    if (!this.data.content.trim()) {
      wx.showToast({ title: '请填写反馈内容', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '提交中...' });

    var typeLabel = this.data.feedbackTypes.find((t) => t.value === this.data.selectedType).label;
    var submitData = {
      type: this.data.selectedType,
      typeLabel: typeLabel,
      content: this.data.content,
      contact: this.data.contact,
      images: []
    };

    var hasImages = this.data.images.length > 0;
    var isCloudImage = hasImages && this.data.images[0].indexOf('cloud://') === 0;

    if (hasImages && !isCloudImage) {
      db.uploadImages(this.data.images, 'feedback')
        .then((fileIDs) => {
          submitData.images = fileIDs;
          this.doSubmitFeedback(submitData);
        })
        .catch(() => {
          wx.hideLoading();
          wx.showToast({ title: '图片上传失败', icon: 'none' });
        });
    } else {
      submitData.images = this.data.images;
      this.doSubmitFeedback(submitData);
    }
  },

  doSubmitFeedback(submitData) {
    db.callFunc('submitFeedback', submitData)
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '反馈提交成功', icon: 'success' });
        this.setData({
          selectedType: 'suggestion',
          content: '',
          contact: '',
          images: []
        });
        this.loadFeedbackHistory();
      })
      .catch((err) => {
        wx.hideLoading();
        wx.showToast({ title: err.msg || '提交失败', icon: 'none' });
      });
  },

  formatTime(date) {
    if (!date) return '';
    var d = new Date(date);
    var year = d.getFullYear();
    var month = (d.getMonth() + 1).toString().padStart(2, '0');
    var day = d.getDate().toString().padStart(2, '0');
    return year + '-' + month + '-' + day;
  },

  onToggleHistory() {
    this.setData({
      showHistory: !this.data.showHistory
    });
  },

  onFeedbackTap(event) {
    const id = event.currentTarget.dataset.id;
    const feedback = this.data.feedbackList.find((f) => f.id === id);
    if (feedback) {
      wx.showModal({
        title: '反馈详情',
        content: '类型：' + feedback.typeLabel + '\n内容：' + feedback.content + '\n状态：' + feedback.status,
        showCancel: false
      });
    }
  },

  onDeleteFeedback(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条反馈记录吗？',
      success: (res) => {
        if (res.confirm) {
          db.remove('feedback', id)
            .then(() => {
              wx.showToast({ title: '已删除', icon: 'success' });
              this.loadFeedbackHistory();
            })
            .catch(() => {
              wx.showToast({ title: '删除失败', icon: 'none' });
            });
        }
      }
    });
  }
});
