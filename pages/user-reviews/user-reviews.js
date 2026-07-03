const db = require('../../utils/cloud-db.js');

Page({
  data: {
    reviewTarget: '',
    reviewText: '',
    score: 5,
    images: [],
    reviews: [],
    defaultReviews: [
      { 
        id: 'default-1',
        target: '阿婆粿条汤', 
        score: 4.8, 
        starFills: [100, 100, 100, 100, 80], 
        text: '汤底清甜，适合早餐。',
        time: '2024-05-01',
        isDefault: true,
        likes: 0
      },
      { 
        id: 'default-2',
        target: '山地番薯', 
        score: 4.7, 
        starFills: [100, 100, 100, 100, 70], 
        text: '直播介绍很清楚，适合作伴手礼。',
        time: '2024-05-02',
        isDefault: true,
        likes: 0
      }
    ]
  },

  onShow() {
    this.loadReviews();
  },

  loadReviews() {
    db.query('reviews', { orderBy: 'createTime desc' }).then(list => {
      const userReviews = list.map(item => ({
        id: item._id,
        target: item.target,
        score: item.score,
        starFills: this.calculateStarFills(item.score),
        text: item.text,
        images: item.images || [],
        time: this.formatTime(item.createTime),
        isDefault: false,
        likes: item.likes || 0
      }));
      const allReviews = this.data.defaultReviews.concat(userReviews);
      allReviews.sort((a, b) => {
        const timeA = a.isDefault ? 0 : 1;
        const timeB = b.isDefault ? 0 : 1;
        return timeB - timeA;
      });
      this.setData({ reviews: allReviews });
    });
  },

  onTargetInput(event) {
    this.setData({ reviewTarget: event.detail.value });
  },

  onTextInput(event) {
    this.setData({ reviewText: event.detail.value });
  },

  onStarTap(event) {
    const score = parseInt(event.currentTarget.dataset.score);
    this.setData({ score });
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
        const newImages = res.tempFiles.map(file => file.tempFilePath);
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

  onSubmitReview() {
    if (!this.data.reviewTarget.trim()) {
      wx.showToast({ title: '请填写评价目标', icon: 'none' });
      return;
    }
    if (!this.data.reviewText.trim()) {
      wx.showToast({ title: '请填写评价内容', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '提交中...' });

    var submitData = {
      target: this.data.reviewTarget,
      score: this.data.score,
      text: this.data.reviewText,
      images: []
    };

    var hasImages = this.data.images.length > 0;
    var isCloudImage = hasImages && this.data.images[0].indexOf('cloud://') === 0;

    if (hasImages && !isCloudImage) {
      db.uploadImages(this.data.images, 'reviews').then(fileIDs => {
        submitData.images = fileIDs;
        this.doSubmitReview(submitData);
      }).catch(() => {
        wx.hideLoading();
        wx.showToast({ title: '图片上传失败', icon: 'none' });
      });
    } else {
      submitData.images = this.data.images;
      this.doSubmitReview(submitData);
    }
  },

  doSubmitReview(submitData) {
    db.callFunc('addReview', submitData).then(() => {
      wx.hideLoading();
      wx.showToast({ title: '评价提交成功', icon: 'success' });
      this.setData({
        reviewTarget: '',
        reviewText: '',
        score: 5,
        images: []
      });
      this.loadReviews();
    }).catch(err => {
      wx.hideLoading();
      wx.showToast({ title: err.msg || '提交失败', icon: 'none' });
    });
  },

  calculateStarFills(score) {
    var fills = [];
    for (var i = 1; i <= 5; i++) {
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

  formatTime(date) {
    if (!date) return '';
    var d = new Date(date);
    var year = d.getFullYear();
    var month = (d.getMonth() + 1).toString().padStart(2, '0');
    var day = d.getDate().toString().padStart(2, '0');
    return year + '-' + month + '-' + day;
  },

  onDeleteReview(event) {
    var id = event.currentTarget.dataset.id;
    var isDefault = event.currentTarget.dataset.default;

    if (isDefault) {
      wx.showToast({ title: '示例评价不能删除', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条评价吗？',
      success: (res) => {
        if (res.confirm) {
          db.remove('reviews', id).then(() => {
            wx.showToast({ title: '已删除', icon: 'success' });
            this.loadReviews();
          }).catch(() => {
            wx.showToast({ title: '删除失败', icon: 'none' });
          });
        }
      }
    });
  },

  onLikeTap(event) {
    var id = event.currentTarget.dataset.id;
    var isDefault = event.currentTarget.dataset.default;

    if (isDefault) {
      var reviews = this.data.reviews.map(function(r) {
        if (r.id === id) {
          return Object.assign({}, r, { likes: r.likes + 1 });
        }
        return r;
      });
      this.setData({ reviews: reviews });
      return;
    }

    var currentLikes = 0;
    this.data.reviews.forEach(function(r) {
      if (r.id === id) currentLikes = r.likes || 0;
    });

    db.update('reviews', id, { likes: currentLikes + 1 }).then(() => {
      this.loadReviews();
    }).catch(() => {
      var reviews = this.data.reviews.map(function(r) {
        if (r.id === id) {
          return Object.assign({}, r, { likes: r.likes + 1 });
        }
        return r;
      });
      this.setData({ reviews: reviews });
    });
  },

  onPreviewImage(event) {
    var url = event.currentTarget.dataset.url;
    var urls = event.currentTarget.dataset.urls || [url];
    if (url && url.indexOf('cloud://') === 0) {
      wx.previewImage({ current: url, urls: urls });
    }
  }
});
