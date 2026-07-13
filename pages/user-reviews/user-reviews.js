const db = require('../../utils/cloud-db.js');

Page({
  data: {
    reviewTarget: '',
    reviewText: '',
    score: 5,
    images: [],
    reviews: [],
    submitting: false,
    defaultReviews: [
      {
        id: 'default-1',
        target: '阿婆粿条汤',
        score: 4.8,
        starFills: [100, 100, 100, 100, 80],
        text: '汤底清甜，适合作为早晨第一站。',
        images: [],
        displayImages: [],
        time: '2024-05-01',
        isDefault: true,
        likes: 0
      },
      {
        id: 'default-2',
        target: '山地番薯',
        score: 4.7,
        starFills: [100, 100, 100, 100, 70],
        text: '直播介绍很清楚，适合做伴手礼。',
        images: [],
        displayImages: [],
        time: '2024-05-02',
        isDefault: true,
        likes: 0
      }
    ]
  },

  onLoad(options) {
    if (options && options.target) {
      this.setData({ reviewTarget: decodeURIComponent(options.target) });
    }
  },

  onShow() {
    this.loadReviews();
  },

  loadReviews() {
    db.query('reviews', { orderBy: 'createTime desc' }).then(list => {
      const cloudImages = [];
      const userReviews = (list || []).map(item => {
        const images = item.images || [];
        images.forEach(img => {
          if (db.isCloudFileID(img)) cloudImages.push(img);
        });
        return {
          id: item._id,
          target: item.target,
          score: item.score,
          starFills: this.calculateStarFills(item.score),
          text: item.text,
          images: images,
          displayImages: images.slice(),
          time: this.formatTime(item.createTime),
          isDefault: false,
          likes: item.likes || 0
        };
      });

      db.getTempFileURLs(cloudImages).then(urlMap => {
        userReviews.forEach(review => {
          review.displayImages = review.images.map(img => {
            var resolved = urlMap[img];
            return resolved || (db.isCloudFileID(img) ? '' : img);
          }).filter(function(url) { return !!url; });
        });
        const allReviews = userReviews.concat(this.data.defaultReviews);
        this.setData({ reviews: allReviews });
      });
    }).catch(() => {
      this.setData({ reviews: this.data.defaultReviews });
    });
  },

  onTargetInput(event) {
    this.setData({ reviewTarget: event.detail.value });
  },

  onTextInput(event) {
    this.setData({ reviewText: event.detail.value });
  },

  onStarTap(event) {
    const score = parseInt(event.currentTarget.dataset.score, 10);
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
      success: res => {
        const newImages = res.tempFiles.map(file => file.tempFilePath);
        this.setData({ images: this.data.images.concat(newImages) });
      }
    });
  },

  onDeleteImage(event) {
    const index = event.currentTarget.dataset.index;
    const images = this.data.images.slice();
    images.splice(index, 1);
    this.setData({ images });
  },

  onSubmitReview() {
    if (this.data.submitting) return;
    if (!this.data.reviewTarget.trim()) {
      wx.showToast({ title: '请填写评价目标', icon: 'none' });
      return;
    }
    if (!this.data.reviewText.trim()) {
      wx.showToast({ title: '请填写评价内容', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });
    wx.showLoading({ title: '提交中...' });

    const submitData = {
      target: this.data.reviewTarget.trim(),
      score: this.data.score,
      text: this.data.reviewText.trim(),
      images: []
    };

    const localImages = this.data.images.slice();
    if (!localImages.length) {
      this.doSubmitReview(submitData);
      return;
    }

    db.uploadImages(localImages, 'reviews').then(fileIDs => {
      submitData.images = fileIDs;
      this.doSubmitReview(submitData);
    }).catch(uploadErr => {
      console.warn('[user-reviews] direct upload failed, fallback to cloud function:', uploadErr);
      db.prepareImagesForCloudFunction(localImages, { quality: 60 }).then(imageFiles => {
        submitData.imageFiles = imageFiles;
        this.doSubmitReview(submitData);
      }).catch(err => {
        console.error('[user-reviews] prepare images failed:', err);
        wx.hideLoading();
        this.setData({ submitting: false });
        wx.showToast({ title: '图片处理失败', icon: 'none' });
      });
    });
  },

  doSubmitReview(submitData) {
    db.callFunc('addReview', submitData).then(() => {
      wx.hideLoading();
      wx.showToast({ title: '评价提交成功', icon: 'success' });
      this.setData({
        reviewTarget: '',
        reviewText: '',
        score: 5,
        images: [],
        submitting: false
      });
      this.loadReviews();
    }).catch(err => {
      wx.hideLoading();
      this.setData({ submitting: false });
      wx.showToast({ title: (err && err.msg) || '提交失败', icon: 'none' });
    });
  },

  calculateStarFills(score) {
    const fills = [];
    const value = parseFloat(score) || 0;
    for (let i = 1; i <= 5; i++) {
      if (value >= i) {
        fills.push(100);
      } else if (value > i - 1) {
        fills.push(Math.round((value - i + 1) * 100));
      } else {
        fills.push(0);
      }
    }
    return fills;
  },

  formatTime(date) {
    if (!date) return '';
    const d = new Date(date);
    const year = d.getFullYear();
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return year + '-' + month + '-' + day;
  },

  onDeleteReview(event) {
    const id = event.currentTarget.dataset.id;
    const isDefault = event.currentTarget.dataset.default;

    if (isDefault) {
      wx.showToast({ title: '示例评价不能删除', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条评价吗？',
      success: res => {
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
    const id = event.currentTarget.dataset.id;
    const isDefault = event.currentTarget.dataset.default;

    if (isDefault) {
      const reviews = this.data.reviews.map(review => {
        if (review.id === id) return Object.assign({}, review, { likes: review.likes + 1 });
        return review;
      });
      this.setData({ reviews });
      return;
    }

    const found = this.data.reviews.find(review => review.id === id);
    const currentLikes = found ? (found.likes || 0) : 0;
    db.update('reviews', id, { likes: currentLikes + 1 }).then(() => {
      this.loadReviews();
    }).catch(() => {
      const reviews = this.data.reviews.map(review => {
        if (review.id === id) return Object.assign({}, review, { likes: review.likes + 1 });
        return review;
      });
      this.setData({ reviews });
    });
  },

  onPreviewImage(event) {
    const url = event.currentTarget.dataset.url;
    let urls = event.currentTarget.dataset.urls || [url];
    if (!Array.isArray(urls)) urls = [url];
    if (url) wx.previewImage({ current: url, urls });
  }
});
