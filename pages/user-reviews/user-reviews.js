Page({
  data: {
    // 评价目标
    reviewTarget: '',
    
    // 评价文字
    reviewText: '',
    
    // 评分（1-5）
    score: 5,
    
    // 上传的图片
    images: [],
    
    // 评价列表
    reviews: [],
    
    // 默认示例评价
    defaultReviews: [
      { 
        id: 'default-1',
        target: '阿婆粿条汤', 
        score: 4.8, 
        starFills: [100, 100, 100, 100, 80], 
        text: '汤底清甜，适合早餐。',
        time: '2024-05-01',
        isDefault: true
      },
      { 
        id: 'default-2',
        target: '山地番薯', 
        score: 4.7, 
        starFills: [100, 100, 100, 100, 70], 
        text: '直播介绍很清楚，适合作伴手礼。',
        time: '2024-05-02',
        isDefault: true
      }
    ]
  },

  onShow() {
    this.loadReviews();
  },

  // 加载评价列表
  loadReviews() {
    const myReviews = wx.getStorageSync('myReviews') || [];
    // 合并默认评价和用户评价
    const allReviews = this.data.defaultReviews.concat(myReviews);
    // 按时间倒序
    allReviews.sort((a, b) => {
      const timeA = a.timestamp || 0;
      const timeB = b.timestamp || 0;
      return timeB - timeA;
    });
    this.setData({ reviews: allReviews });
  },

  // 输入评价目标
  onTargetInput(event) {
    this.setData({
      reviewTarget: event.detail.value
    });
  },

  // 输入评价文字
  onTextInput(event) {
    this.setData({
      reviewText: event.detail.value
    });
  },

  // 点击星星评分
  onStarTap(event) {
    const score = parseInt(event.currentTarget.dataset.score);
    this.setData({ score });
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

  // 提交评价
  onSubmitReview() {
    // 验证输入
    if (!this.data.reviewTarget.trim()) {
      wx.showToast({
        title: '请填写评价目标',
        icon: 'none'
      });
      return;
    }

    if (!this.data.reviewText.trim()) {
      wx.showToast({
        title: '请填写评价内容',
        icon: 'none'
      });
      return;
    }

    // 构建评价对象
    const review = {
      id: Date.now().toString(),
      target: this.data.reviewTarget,
      score: this.data.score,
      starFills: this.calculateStarFills(this.data.score),
      text: this.data.reviewText,
      images: this.data.images,
      timestamp: Date.now(),
      time: this.formatTime(new Date()),
      isDefault: false,
      likes: 0
    };

    // 保存到本地存储
    const myReviews = wx.getStorageSync('myReviews') || [];
    myReviews.push(review);
    wx.setStorageSync('myReviews', myReviews);

    // 显示成功提示
    wx.showToast({
      title: '评价提交成功',
      icon: 'success'
    });

    // 重置表单
    this.setData({
      reviewTarget: '',
      reviewText: '',
      score: 5,
      images: []
    });

    // 刷新评价列表
    this.loadReviews();
  },

  // 计算星级填充
  calculateStarFills(score) {
    const fills = [];
    for (let i = 1; i <= 5; i++) {
      if (score >= i) {
        fills.push(100);
      } else if (score > i - 1) {
        fills.push(Math.round((score - i + 1) * 100));
      } else {
        fills.push(0);
      }
    }
    return fills;
  },

  // 格式化时间
  formatTime(date) {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  // 删除评价
  onDeleteReview(event) {
    const id = event.currentTarget.dataset.id;
    const isDefault = event.currentTarget.dataset.default;
    
    // 默认评价不能删除
    if (isDefault) {
      wx.showToast({
        title: '示例评价不能删除',
        icon: 'none'
      });
      return;
    }

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条评价吗？',
      success: (res) => {
        if (res.confirm) {
          let myReviews = wx.getStorageSync('myReviews') || [];
          myReviews = myReviews.filter(r => r.id !== id);
          wx.setStorageSync('myReviews', myReviews);
          this.loadReviews();
          wx.showToast({
            title: '已删除',
            icon: 'success'
          });
        }
      }
    });
  },

  // 点赞评价
  onLikeTap(event) {
    const id = event.currentTarget.dataset.id;
    const isDefault = event.currentTarget.dataset.default;
    
    // 默认评价的点赞只在前端临时生效
    if (isDefault) {
      const reviews = this.data.reviews.map(r => {
        if (r.id === id) {
          return { ...r, likes: r.likes + 1 };
        }
        return r;
      });
      this.setData({ reviews });
      return;
    }

    // 用户自己的评价
    let myReviews = wx.getStorageSync('myReviews') || [];
    myReviews = myReviews.map(r => {
      if (r.id === id) {
        return { ...r, likes: r.likes + 1 };
      }
      return r;
    });
    wx.setStorageSync('myReviews', myReviews);
    this.loadReviews();
  }
});
