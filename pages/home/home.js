const db = require('../../utils/cloud-db.js');

function normalizeImageUrl(value) {
  if (typeof value !== 'string') return '';
  var url = value.trim();
  if (!url || url === '<URL>' || url === 'URL' || url === 'undefined' || url === 'null') return '';
  if (url.indexOf('<') >= 0 || url.indexOf('>') >= 0) return '';
  return url;
}

function normalizeImageList(value) {
  if (Array.isArray(value)) {
    return value.map(normalizeImageUrl).filter(function (url) {
      return !!url;
    });
  }
  var single = normalizeImageUrl(value);
  return single ? [single] : [];
}

function resolveCloudImageFields(items, fields) {
  items = items || [];
  var fileIDs = [];
  items.forEach(function (item) {
    fields.forEach(function (field) {
      var value = item[field];
      if (Array.isArray(value)) {
        value.forEach(function (url) {
          if (db.isCloudFileID(url) && fileIDs.indexOf(url) < 0) fileIDs.push(url);
        });
      } else if (db.isCloudFileID(value) && fileIDs.indexOf(value) < 0) {
        fileIDs.push(value);
      }
    });
  });

  if (!fileIDs.length) return Promise.resolve(items);

  return db
    .getTempFileURLs(fileIDs)
    .then(function (urlMap) {
      items.forEach(function (item) {
        fields.forEach(function (field) {
          var value = item[field];
          if (Array.isArray(value)) {
            item[field] = value
              .map(function (url) {
                // 云文件转换失败时返回空字符串，避免 cloud:// 被当作本地路径导致 500
                var resolved = urlMap[url];
                if (resolved) return normalizeImageUrl(resolved);
                if (db.isCloudFileID(url)) return '';
                return normalizeImageUrl(url);
              })
              .filter(function (url) {
                return !!url;
              });
          } else {
            var resolved = urlMap[value];
            if (resolved) {
              item[field] = normalizeImageUrl(resolved);
            } else if (db.isCloudFileID(value)) {
              item[field] = '';
            } else {
              item[field] = normalizeImageUrl(value);
            }
          }
        });
      });
      return items;
    })
    .catch(function (err) {
      // getTempFileURLs 完全失败时，清空所有云文件字段避免渲染错误
      console.warn('[home] getTempFileURLs failed, clearing cloud images:', err);
      items.forEach(function (item) {
        fields.forEach(function (field) {
          var value = item[field];
          if (Array.isArray(value)) {
            item[field] = value
              .filter(function (url) {
                return !db.isCloudFileID(url);
              })
              .map(normalizeImageUrl)
              .filter(function (url) {
                return !!url;
              });
          } else if (db.isCloudFileID(value)) {
            item[field] = '';
          }
        });
      });
      return items;
    });
}

Page({
  data: {
    theme: {
      gradientStart: '#2f6b4f',
      gradientMiddle: '#356b55',
      gradientEnd: '#d79a41',
      boxShadowColor: 'rgba(47, 107, 79, 0.26)',
      navBgColor: '#2f6b4f',
      primaryBtnText: '#285741'
    },

    stats: [], // 从云数据库实时统计，见 fetchStats()
    quickEntries: [
      { icon: '食', title: '美食探店', desc: '粿条汤/手工面/鼎了粿', type: 'food' },
      { icon: '农', title: '农产品', desc: '特产图文与直播广告', type: 'farm' },
      { icon: '停', title: '便民服务', desc: '停车/充电/洗手间', type: 'service' },
      { icon: '画', title: '墙绘打卡', desc: '导航点位与晒图活动', type: 'mural' }
    ],
    banners: [],
    // 下方各 section 数据均从云数据库拉取；初始为空，避免显示写死/过时的 fallback 内容
    shops: [],
    farmProducts: [],
    // 精选农产品轮播
    featuredProducts: [],
    services: [],
    routes: [],
    activities: [],
    // ====== 问卷弹窗 ======
    surveyModal: {
      show: false,
      id: '',
      title: '',
      desc: '',
      questionCount: 0
    }
  },

  onShow() {
    this.fetchCloudContent(); // 从云数据库同步内容
    this.fetchStats(); // 从云数据库统计首页数据
    this.checkLatestSurvey(); // 检查最新问卷，弹窗提醒

    var myBookings = wx.getStorageSync('myBookings') || [];
    var activities = this.data.activities.map(function (activity) {
      return {
        ...activity,
        used: myBookings.some(function (item) {
          return item.id === activity.id;
        })
      };
    });
    this.setData({ activities: activities });
  },

  // 从云数据库加载内容（Web管理后台修改后自动同步）
  // 重要：云数据为空时也要 setData([]) 清空，否则页面会显示写死的 fallback 数据
  fetchCloudContent() {
    var that = this;
    // 加载轮播图
    db.query('content_banners', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then((data) => {
        if (data && data.length > 0) {
          var banners = data.map(function (item) {
            return {
              id: item._id,
              title: item.title || '',
              image: normalizeImageUrl(item.image),
              linkType: item.linkType || 'none',
              linkId: item.linkId || ''
            };
          });

          resolveCloudImageFields(banners, ['image']).then(function (resolved) {
            that.setData({
              banners: resolved.filter(function (item) {
                return !!item.image;
              })
            });
          });
        } else {
          that.setData({ banners: [] });
        }
      })
      .catch(function () {
        that.setData({ banners: [] });
      });
    // 加载美食探店
    db.query('content_shops', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then((data) => {
        if (data && data.length > 0) {
          var shops = data.map(function (item) {
            return {
              name: item.name || item.title,
              coverText: item.coverText || (item.name || item.title || '').slice(0, 2),
              tag: item.tag || '',
              score: item.score || '',
              starFills: item.starFills || that.generateStars(item.score),
              desc: item.desc || '',
              coverClass: item.coverClass || 'shop-card__photo--gold',
              images: normalizeImageList(item.images || item.image || item.coverImage),
              id: item.id || item._id
            };
          });
          resolveCloudImageFields(shops, ['images']).then(function (resolved) {
            that.setData({ shops: resolved });
          });
        } else {
          // 云数据为空：清空列表，避免显示 fallback 数据
          that.setData({ shops: [] });
        }
      })
      .catch(function () {
        that.setData({ shops: [] });
      });

    // 加载农产品
    db.query('content_products', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then((data) => {
        if (data && data.length > 0) {
          var farmProducts = data.map(function (item) {
            return {
              name: item.name || item.title,
              label: item.label || item.coverTag || '淘宝在售',
              colorClass: item.colorClass || 'product-card--green',
              images: normalizeImageList(item.images || item.image || item.coverImage),
              id: item.id || item._id
            };
          });
          var featured = data.slice(0, 3).map(function (item, i) {
            var gradients = [
              'linear-gradient(135deg, #5a7a3a, #8ba85c)',
              'linear-gradient(135deg, #d49a3a, #e8c06a)',
              'linear-gradient(135deg, #6b8f5e, #9abf88)'
            ];
            var emojis = ['🥒', '🥞', '🎋'];
            return {
              name: item.name || item.title,
              desc: item.coverSummary || item.summary || '',
              emoji: emojis[i] || '🌾',
              gradient: gradients[i] || gradients[0],
              images: normalizeImageList(item.images || item.image || item.coverImage),
              id: item.id || item._id
            };
          });
          resolveCloudImageFields(farmProducts.concat(featured), ['images']).then(function () {
            that.setData({ farmProducts: farmProducts, featuredProducts: featured });
          });
        } else {
          that.setData({ farmProducts: [], featuredProducts: [] });
        }
      })
      .catch(function () {
        that.setData({ farmProducts: [], featuredProducts: [] });
      });

    // 加载文旅路线
    db.query('content_routes', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then((data) => {
        if (data && data.length > 0) {
          var routes = data.map(function (item) {
            return {
              title: item.title,
              meta: item.meta || (item.stops ? item.stops.join(' → ') : ''),
              duration: item.duration || '',
              id: item.id || item._id
            };
          });
          that.setData({ routes: routes });
        } else {
          that.setData({ routes: [] });
        }
      })
      .catch(function () {
        that.setData({ routes: [] });
      });

    // 加载便民设施
    db.query('content_facilities', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then((data) => {
        if (data && data.length > 0) {
          var services = data.map(function (item) {
            return {
              name: item.name || item.title,
              count: item.count || '',
              images: normalizeImageList(item.images || item.image || item.coverImage),
              id: item.id || item._id
            };
          });
          resolveCloudImageFields(services, ['images']).then(function (resolved) {
            that.setData({ services: resolved });
          });
        } else {
          that.setData({ services: [] });
        }
      })
      .catch(function () {
        that.setData({ services: [] });
      });

    // 加载研学活动/墙绘（从 content_murals 集合加载）
    db.query('content_murals', { where: { status: 'active' }, orderBy: 'sort asc' })
      .then((data) => {
        if (data && data.length > 0) {
          var myBookings = wx.getStorageSync('myBookings') || [];
          var activities = data.map(function (item) {
            return {
              title: item.title || item.name,
              time: item.time || '',
              remain: item.remain || '',
              images: normalizeImageList(item.images || item.image || item.coverImage),
              id: item.id || item._id,
              used: myBookings.some(function (b) {
                return b.id === (item.id || item._id);
              })
            };
          });
          resolveCloudImageFields(activities, ['images']).then(function (resolved) {
            that.setData({ activities: resolved });
          });
        } else {
          that.setData({ activities: [] });
        }
      })
      .catch(function () {
        that.setData({ activities: [] });
      });
  },

  // 实时统计首页 stats 三个数字（与后台 admin-panel 一致）
  // 直接用 db.count 统计集合数量，无需云函数
  fetchStats() {
    var that = this;
    Promise.all([db.count('content_shops'), db.count('content_murals')])
      .then(function (results) {
        var shopsCount = results[0] || 0;
        var muralsCount = results[1] || 0;
        that.setData({
          stats: [
            { value: String(shopsCount), label: '本地老店' },
            { value: String(muralsCount), label: '墙绘点位' },
            { value: String(muralsCount), label: '亲子活动' }
          ]
        });
      })
      .catch(function (err) {
        console.warn('[home] fetchStats failed:', err);
        that.setData({ stats: [] });
      });
  },

  // 根据评分生成星级数组
  generateStars: function (score) {
    var s = parseFloat(score) || 0;
    var stars = [];
    for (var i = 1; i <= 5; i++) {
      if (i <= s) stars.push('100%');
      else if (i - 0.5 <= s) stars.push((s - Math.floor(s)) * 100 + '%');
      else stars.push('0%');
    }
    return stars;
  },

  // ==================== 页面跳转 ====================

  // 未开发功能提示弹窗（替代所有导航功能）
  onPendingFeatureTap: function () {
    wx.showToast({
      title: '该功能待开发',
      icon: 'none',
      duration: 2000
    });
  },

  // 便民服务浏览（跳转到便民设施详情页）
  onServiceBrowseTap: function () {
    wx.navigateTo({ url: '/pages/map/map' });
  },

  // 便民服务单项查看详情
  onServiceDetailTap: function (event) {
    var id = event.currentTarget.dataset.id || 'service-parking';
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id });
  },

  onRoutesTap: function () {
    wx.navigateTo({ url: '/pages/routes/routes' });
  },

  onCategoryTap: function (event) {
    var type = event.currentTarget.dataset.type || 'food';
    wx.navigateTo({ url: '/pages/category/category?type=' + type });
  },

  onDetailTap: function (event) {
    var id = event.currentTarget.dataset.id || 'shop-guotiao';
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id });
  },

  onBannerTap: function (event) {
    var linkType = event.currentTarget.dataset.linktype;
    var linkId = event.currentTarget.dataset.linkid;
    if (linkType === 'shop' || linkType === 'product') {
      if (linkId) {
        wx.navigateTo({ url: '/pages/detail/detail?id=' + linkId });
      }
    }
  },

  onActivityDetailTap: function (event) {
    var id = event.currentTarget.dataset.id || 'paint';
    wx.navigateTo({ url: '/pages/activity/activity?id=' + id });
  },

  onReserveTap: function (event) {
    var id = event.currentTarget.dataset.id || 'paint';
    var activity = this.data.activities.find(function (item) {
      return item.id === id;
    });
    if (!activity || activity.used) return;
    wx.navigateTo({
      url:
        '/pages/booking-form/booking-form?id=' +
        activity.id +
        '&title=' +
        encodeURIComponent(activity.title) +
        '&remain=' +
        encodeURIComponent(activity.remain)
    });
  },

  // ==================== 问卷弹窗 ====================

  // 检查是否有最新已发布问卷，弹窗提醒用户填写
  checkLatestSurvey: function () {
    var that = this;
    // 先检查是否已关闭过该弹窗（本次会话内不再重复弹出）
    var dismissedId = wx.getStorageSync('survey_modal_dismissed');
    // 查询最新一条已发布的问卷
    db.query('surveys', {
      where: { status: 'published' },
      orderBy: 'createTime desc',
      limit: 1
    })
      .then(function (list) {
        if (!list || list.length === 0) return;
        var survey = list[0];
        // 如果用户已关闭过此问卷的弹窗，不再弹出
        if (dismissedId === survey._id) return;
        that.setData({
          surveyModal: {
            show: true,
            id: survey._id,
            title: survey.title || '最新问卷',
            desc: survey.description || '参与问卷，帮助我们更好地服务您',
            questionCount: (survey.questions || []).length
          }
        });
      })
      .catch(function (err) {
        console.error('[home] 问卷弹窗查询失败:', err);
      });
  },

  // 点击"去填写" → 跳转问卷填写页
  onSurveyGoTap: function () {
    var id = this.data.surveyModal.id;
    this.setData({ 'surveyModal.show': false });
    if (id) {
      wx.navigateTo({ url: '/pages/survey-answer/survey-answer?id=' + id });
    }
  },

  // 点击"暂不填写" → 关闭弹窗，记录已关闭的问卷ID（本次会话不再弹出）
  onSurveyDismissTap: function () {
    var id = this.data.surveyModal.id;
    this.setData({ 'surveyModal.show': false });
    // 记录用户已关闭的问卷ID，避免每次进首页都弹出同一个问卷
    if (id) {
      wx.setStorageSync('survey_modal_dismissed', id);
    }
  }
});
