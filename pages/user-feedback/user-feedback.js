Page({
  data: {
    // 反馈类型
    feedbackTypes: [
      { value: 'suggestion', label: '功能建议' },
      { value: 'bug', label: '问题反馈' },
      { value: 'experience', label: '体验评价' },
      { value: 'other', label: '其他' }
    ],
    selectedType: 'suggestion',
    
    // 反馈内容
    content: '',
    
    // 联系方式（可选）
    contact: '',
    
    // 上传的图片
    images: [],
    
    // 反馈历史
    feedbackList: [],
    
    // 是否显示历史记录
    showHistory: false
  },

  onShow() {
    // 加载历史反馈记录
    this.loadFeedbackHistory();
  },

  // 加载历史反馈
  loadFeedbackHistory() {
    const feedbackList = wx.getStorageSync('feedbackList') || [];
    // 按时间倒序排列
    feedbackList.sort((a, b) => b.timestamp - a.timestamp);
    this.setData({ feedbackList });
  },

  // 选择反馈类型
  onTypeTap(event) {
    this.setData({
      selectedType: event.currentTarget.dataset.type
    });
  },

  // 输入反馈内容
  onContentInput(event) {
    this.setData({
      content: event.detail.value
    });
  },

  // 输入联系方式
  onContactInput(event) {
    this.setData({
      contact: event.detail.value
    });
  },

  // 选择图片
  onChooseImage() {
    const remaining = 3 - this.data.images.length;
    if (remaining <= 0) {
      wx.showToast({
        title: '最多上传3张图片',
        icon: 'none'
      });
      return;
    }

    wx.chooseMedia({
      count: remaining,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const newImages = res.tempFiles.map(file => file.tempFilePath);
        this.setData({
          images: this.data.images.concat(newImages)
        });
      }
    });
  },

  // 删除图片
  onDeleteImage(event) {
    const index = event.currentTarget.dataset.index;
    const images = this.data.images;
    images.splice(index, 1);
    this.setData({ images });
  },

  // 提交反馈
  onSubmitTap() {
    // 验证输入
    if (!this.data.content.trim()) {
      wx.showToast({
        title: '请填写反馈内容',
        icon: 'none'
      });
      return;
    }

    // 构建反馈对象
    const feedback = {
      id: Date.now().toString(),
      type: this.data.selectedType,
      typeLabel: this.data.feedbackTypes.find(t => t.value === this.data.selectedType).label,
      content: this.data.content,
      contact: this.data.contact,
      images: this.data.images,
      timestamp: Date.now(),
      status: '已提交',
      reply: ''
    };

    // 保存到本地存储
    const feedbackList = wx.getStorageSync('feedbackList') || [];
    feedbackList.push(feedback);
    wx.setStorageSync('feedbackList', feedbackList);

    // 显示成功提示
    wx.showToast({
      title: '反馈提交成功',
      icon: 'success'
    });

    // 重置表单
    this.setData({
      selectedType: 'suggestion',
      content: '',
      contact: '',
      images: []
    });

    // 刷新历史记录
    this.loadFeedbackHistory();
  },

  // 切换显示历史记录
  onToggleHistory() {
    this.setData({
      showHistory: !this.data.showHistory
    });
  },

  // 查看反馈详情
  onFeedbackTap(event) {
    const id = event.currentTarget.dataset.id;
    const feedback = this.data.feedbackList.find(f => f.id === id);
    if (feedback) {
      wx.showModal({
        title: '反馈详情',
        content: `类型：${feedback.typeLabel}\n内容：${feedback.content}\n状态：${feedback.status}`,
        showCancel: false
      });
    }
  },

  // 删除反馈记录
  onDeleteFeedback(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条反馈记录吗？',
      success: (res) => {
        if (res.confirm) {
          let feedbackList = wx.getStorageSync('feedbackList') || [];
          feedbackList = feedbackList.filter(f => f.id !== id);
          wx.setStorageSync('feedbackList', feedbackList);
          this.loadFeedbackHistory();
          wx.showToast({
            title: '已删除',
            icon: 'success'
          });
        }
      }
    });
  }
});
