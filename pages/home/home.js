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
    return value.map(normalizeImageUrl).filter(function(url) { return !!url; });
  }
  var single = normalizeImageUrl(value);
  return single ? [single] : [];
}

function resolveCloudImageFields(items, fields) {
  items = items || [];
  var fileIDs = [];
  items.forEach(function(item) {
    fields.forEach(function(field) {
      var value = item[field];
      if (Array.isArray(value)) {
        value.forEach(function(url) {
          if (db.isCloudFileID(url) && fileIDs.indexOf(url) < 0) fileIDs.push(url);
        });
      } else if (db.isCloudFileID(value) && fileIDs.indexOf(value) < 0) {
        fileIDs.push(value);
      }
    });
  });

  if (!fileIDs.length) return Promise.resolve(items);

  return db.getTempFileURLs(fileIDs).then(function(urlMap) {
    items.forEach(function(item) {
      fields.forEach(function(field) {
        var value = item[field];
        if (Array.isArray(value)) {
          item[field] = value.map(function(url) {
            // 云文件转换失败时返回空字符串，避免 cloud:// 被当作本地路径导致 500
            var resolved = urlMap[url];
            if (resolved) return normalizeImageUrl(resolved);
            if (db.isCloudFileID(url)) return '';
            return normalizeImageUrl(url);
          }).filter(function(url) { return !!url; });
        } else {
          var resolved = urlMap[value];
          if (resolved) { item[field] = normalizeImageUrl(resolved); }
          else if (db.isCloudFileID(value)) { item[field] = ''; }
          else { item[field] = normalizeImageUrl(value); }
        }
      });
    });
    return items;
  }).catch(function(err) {
    // getTempFileURLs 完全失败时，清空所有云文件字段避免渲染错误
    console.warn('[home] getTempFileURLs failed, clearing cloud images:', err);
    items.forEach(function(item) {
      fields.forEach(function(field) {
        var value = item[field];
        if (Array.isArray(value)) {
          item[field] = value.filter(function(url) { return !db.isCloudFileID(url); }).map(normalizeImageUrl).filter(function(url) { return !!url; });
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
<<<<<<< Updated upstream
=======
    // ====== 天气相关 ======
    weatherTemp: '--',
    weatherTempMin: '--',
    weatherDesc: '加载中...',
    weatherCode: '100', // 和风天气天气代码
    weatherIcon: '☀️',  // 天气图标
    weatherLocation: '新亨镇',  // 固定位置名称
    travelAdvice: '加载中...',
    // 动态主题色（根据天气自动切换）
>>>>>>> Stashed changes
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
      { icon: "食", title: "美食探店", desc: "粿条汤/手工面/鼎了粿", type: "food" },
      { icon: "农", title: "农产品", desc: "特产图文与直播广告", type: "farm" },
      { icon: "停", title: "便民服务", desc: "停车/充电/洗手间", type: "service" },
      { icon: "画", title: "墙绘打卡", desc: "导航点位与晒图活动", type: "mural" }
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

<<<<<<< Updated upstream
=======
  // ==================== 和风天气天气代码 → 主题映射 ====================
  // 和风天气图标代码：https://dev.qweather.com/docs/resource/icons/
  // 100-104 晴/多云/阴 | 150-154 夜间 | 300-321 雨 | 324-335 雪/雨雪 | 400-409 风 | 500-514 雾/霾

  applyThemeByWeatherCode(weatherCode, temp) {
    var t = parseInt(temp) || 25;
    var code = parseInt(weatherCode) || 100;

    // 天气图标映射
    var iconMap = {
      100: '☀️', 101: '🌤️', 102: '🌤️', 103: '⛅', 104: '☁️',
      150: '🌙', 151: '🌙', 152: '🌙', 153: '☁️', 154: '☁️',
      300: '🌦️', 301: '🌦️', 302: '🌦️', 303: '🌧️', 304: '🌧️', 305: '🌧️',
      306: '⛈️', 307: '⛈️', 308: '⛈️', 309: '⛈️',
      310: '🌧️', 311: '🌧️', 312: '🌧️', 313: '🌧️',
      314: '🌧️', 315: '🌧️', 316: '🌧️', 317: '🌧️', 318: '🌧️', 319: '🌧️',
      320: '🌧️', 321: '🌧️',
      324: '🌧️', 325: '🌧️', 326: '🌧️', 327: '🌧️',
      328: '🌨️', 329: '🌨️', 330: '🌨️', 331: '🌨️', 332: '🌨️', 333: '🌨️',
      334: '🌨️', 335: '🌨️',
      400: '💨', 401: '💨',
      500: '🌫️', 501: '🌫️', 502: '🌫️', 503: '🌫️', 504: '🌫️', 505: '🌫️',
      506: '🌫️', 507: '🌫️', 508: '🌫️', 509: '🌫️', 510: '🌫️', 511: '🌫️',
      512: '🌫️', 513: '🌫️', 514: '🌫️'
    };

    // 天气描述映射
    var descMap = {
      100: '晴', 101: '多云', 102: '少云', 103: '晴间多云', 104: '阴',
      150: '晴', 151: '晴',
      300: '阵雨', 301: '阵雨', 302: '雷阵雨', 303: '强阵雨', 304: '强阵雨', 305: '强阵雨',
      306: '雷阵雨', 307: '雷阵雨', 308: '雷阵雨', 309: '雷阵雨伴有冰雹',
      310: '暴雨', 311: '暴雨', 312: '大暴雨', 313: '特大暴雨',
      314: '强降水', 315: '雨',
      316: '雨', 317: '小雨-中雨', 318: '中雨-大雨', 319: '大雨-暴雨',
      320: '暴雨-大暴雨', 321: '大暴雨-特大暴雨',
      324: '雨雪', 325: '雨雪', 326: '雨夹雪', 327: '冻雨',
      328: '雪', 329: '小雪', 330: '中雪', 331: '大雪',
      332: '暴雪', 333: '特大暴雪', 334: '暴雪', 335: '暴雪',
      400: '有风', 401: '有风',
      500: '薄雾', 501: '雾', 502: '大雾', 503: '大雾', 504: '大雾',
      505: '霾', 506: '霾', 507: '霾', 508: '霾', 509: '霾',
      510: '霾', 511: '霾', 512: '霾', 513: '霾', 514: '霾'
    };

    // ====== 主题色映射 ======
    var theme = {};

    if (code >= 100 && code <= 104) {
      // ☀️ 晴天 — 清新绿
      theme = {
        gradientStart: '#2f6b4f', gradientMiddle: '#356b55', gradientEnd: '#d79a41',
        boxShadowColor: 'rgba(47, 107, 79, 0.26)', navBgColor: '#2f6b4f',
        advice: t > 33 ? '高温' : (t < 5 ? '寒冷' : '适合出游')
      };
    } else if (code >= 150 && code <= 154) {
      // 🌙 夜间 — 深蓝
      theme = {
        gradientStart: '#2c3e5a', gradientMiddle: '#3d5678', gradientEnd: '#8a7a5a',
        boxShadowColor: 'rgba(44, 62, 90, 0.30)', navBgColor: '#2c3e5a',
        advice: '夜晚出行注意安全'
      };
    } else if (code >= 300 && code <= 309) {
      // 🌦️/⛈️ 阵雨/雷阵雨 — 淡蓝紫
      theme = {
        gradientStart: '#8fa8c8', gradientMiddle: '#a8c0dc', gradientEnd: '#d9b08a',
        boxShadowColor: 'rgba(143, 168, 200, 0.26)', navBgColor: '#8fa8c8',
        advice: '带伞出行'
      };
    } else if (code >= 310 && code <= 321) {
      // 🌧️ 雨(中/大/暴雨) — 灰蓝
      theme = {
        gradientStart: '#7a8a9e', gradientMiddle: '#95a5b8', gradientEnd: '#c8b090',
        boxShadowColor: 'rgba(122, 138, 158, 0.26)', navBgColor: '#7a8a9e',
        advice: code >= 310 ? '暴雨，不宜出行' : '雨天路滑，注意安全'
      };
    } else if (code >= 324 && code <= 327) {
      // 🌧️ 雨雪混合 — 冷灰
      theme = {
        gradientStart: '#7a8ca5', gradientMiddle: '#8fa0b8', gradientEnd: '#c0b098',
        boxShadowColor: 'rgba(122, 140, 165, 0.24)', navBgColor: '#7a8ca5',
        advice: '雨雪天气，注意防滑'
      };
    } else if (code >= 328 && code <= 335) {
      // ❄️ 雪 — 冷蓝白
      theme = {
        gradientStart: '#8ca8c4', gradientMiddle: '#a8c4de', gradientEnd: '#d4cba8',
        boxShadowColor: 'rgba(140, 168, 196, 0.24)', navBgColor: '#8ca8c4',
        advice: t < 0 ? '严寒注意保暖' : '降雪，路滑慢行'
      };
    } else if (code >= 400 && code <= 409) {
      // 💨 风 — 土黄
      theme = {
        gradientStart: '#b5a878', gradientMiddle: '#c8bc90', gradientEnd: '#dccaa0',
        boxShadowColor: 'rgba(181, 168, 120, 0.22)', navBgColor: '#b5a878',
        advice: '风力较大，注意防风'
      };
    } else if (code >= 500 && code <= 514) {
      // 🌫️ 雾/霾 — 暖灰
      theme = {
        gradientStart: '#9a9278', gradientMiddle: '#b5ada0', gradientEnd: '#d4c49a',
        boxShadowColor: 'rgba(154, 146, 120, 0.22)', navBgColor: '#9a9278',
        advice: '有雾，小心驾驶'
      };
    } else {
      theme = {
        gradientStart: '#2f6b4f', gradientMiddle: '#356b55', gradientEnd: '#d79a41',
        boxShadowColor: 'rgba(47, 107, 79, 0.26)', navBgColor: '#2f6b4f',
        advice: '适合出游'
      };
    }

    return {
      theme: theme,
      icon: iconMap[code] || '🌤️',
      desc: descMap[code] || '多云'
    };
  },

>>>>>>> Stashed changes
  onShow() {
    this.fetchCloudContent(); // 从云数据库同步内容
    this.fetchStats(); // 从云数据库统计首页数据
    this.checkLatestSurvey(); // 检查最新问卷，弹窗提醒

    var myBookings = wx.getStorageSync("myBookings") || [];
    var activities = this.data.activities.map(function(activity) {
      return {
        ...activity,
        used: myBookings.some(function(item) { return item.id === activity.id; })
      };
    });
    this.setData({ activities: activities });
  },

  // 从云数据库加载内容（Web管理后台修改后自动同步）
  // 重要：云数据为空时也要 setData([]) 清空，否则页面会显示写死的 fallback 数据
  fetchCloudContent() {
    var that = this;
    // 加载轮播图
    db.query('content_banners', { where: { status: 'active' }, orderBy: 'sort asc' }).then(data => {
      if (data && data.length > 0) {
        var banners = data.map(function(item) {
          return {
            id: item._id,
            title: item.title || '',
            image: normalizeImageUrl(item.image),
            linkType: item.linkType || 'none',
            linkId: item.linkId || ''
          };
        });

        resolveCloudImageFields(banners, ['image']).then(function(resolved) {
          that.setData({
            banners: resolved.filter(function(item) { return !!item.image; })
          });
        });
      } else {
        that.setData({ banners: [] });
      }
    }).catch(function() {
      that.setData({ banners: [] });
    });
    // 加载美食探店
    db.query('content_shops', { where: { status: 'active' }, orderBy: 'sort asc' }).then(data => {
      if (data && data.length > 0) {
        var shops = data.map(function(item) {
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
        resolveCloudImageFields(shops, ['images']).then(function(resolved) {
          that.setData({ shops: resolved });
        });
      } else {
        // 云数据为空：清空列表，避免显示 fallback 数据
        that.setData({ shops: [] });
      }
    }).catch(function() {
      that.setData({ shops: [] });
    });

    // 加载农产品
    db.query('content_products', { where: { status: 'active' }, orderBy: 'sort asc' }).then(data => {
      if (data && data.length > 0) {
        var farmProducts = data.map(function(item) {
          return {
            name: item.name || item.title,
            label: item.label || item.coverTag || '淘宝在售',
            colorClass: item.colorClass || 'product-card--green',
            images: normalizeImageList(item.images || item.image || item.coverImage),
            id: item.id || item._id
          };
        });
        var featured = data.slice(0, 3).map(function(item, i) {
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
        resolveCloudImageFields(farmProducts.concat(featured), ['images']).then(function() {
          that.setData({ farmProducts: farmProducts, featuredProducts: featured });
        });
      } else {
        that.setData({ farmProducts: [], featuredProducts: [] });
      }
    }).catch(function() {
      that.setData({ farmProducts: [], featuredProducts: [] });
    });

    // 加载文旅路线
    db.query('content_routes', { where: { status: 'active' }, orderBy: 'sort asc' }).then(data => {
      if (data && data.length > 0) {
        var routes = data.map(function(item) {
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
    }).catch(function() {
      that.setData({ routes: [] });
    });

    // 加载便民设施
    db.query('content_facilities', { where: { status: 'active' }, orderBy: 'sort asc' }).then(data => {
      if (data && data.length > 0) {
        var services = data.map(function(item) {
          return {
            name: item.name || item.title,
            count: item.count || '',
            images: normalizeImageList(item.images || item.image || item.coverImage),
            id: item.id || item._id
          };
        });
        resolveCloudImageFields(services, ['images']).then(function(resolved) {
          that.setData({ services: resolved });
        });
      } else {
        that.setData({ services: [] });
      }
    }).catch(function() {
      that.setData({ services: [] });
    });

    // 加载研学活动/墙绘（从 content_murals 集合加载）
    db.query('content_murals', { where: { status: 'active' }, orderBy: 'sort asc' }).then(data => {
      if (data && data.length > 0) {
        var myBookings = wx.getStorageSync("myBookings") || [];
        var activities = data.map(function(item) {
          return {
            title: item.title || item.name,
            time: item.time || '',
            remain: item.remain || '',
            images: normalizeImageList(item.images || item.image || item.coverImage),
            id: item.id || item._id,
            used: myBookings.some(function(b) { return b.id === (item.id || item._id); })
          };
        });
        resolveCloudImageFields(activities, ['images']).then(function(resolved) {
          that.setData({ activities: resolved });
        });
      } else {
        that.setData({ activities: [] });
      }
    }).catch(function() {
      that.setData({ activities: [] });
    });
  },

  // 实时统计首页 stats 三个数字（与后台 admin-panel 一致）
  // 直接用 db.count 统计集合数量，无需云函数
  fetchStats() {
    var that = this;
    Promise.all([
      db.count('content_shops'),
      db.count('content_murals')
    ]).then(function(results) {
      var shopsCount = results[0] || 0;
      var muralsCount = results[1] || 0;
      that.setData({
        stats: [
          { value: String(shopsCount), label: '本地老店' },
          { value: String(muralsCount), label: '墙绘点位' },
          { value: String(muralsCount), label: '亲子活动' }
        ]
      });
    }).catch(function(err) {
      console.warn('[home] fetchStats failed:', err);
      that.setData({ stats: [] });
    });
  },

  // 根据评分生成星级数组
  generateStars: function(score) {
    var s = parseFloat(score) || 0;
    var stars = [];
    for (var i = 1; i <= 5; i++) {
      if (i <= s) stars.push('100%');
      else if (i - 0.5 <= s) stars.push((s - Math.floor(s)) * 100 + '%');
      else stars.push('0%');
    }
    return stars;
  },

<<<<<<< Updated upstream
=======
  // ==================== 获取天气（固定位置：揭阳市新亨镇）====================
  // 新亨镇坐标：纬度 23.53，经度 116.38
  LOCATION: {
    lat: 23.53,
    lon: 116.38,
    name: '新亨镇'
  },

  fetchWeather() {
    var that = this;

    // 先展示缓存
    var cached = wx.getStorageSync('cachedWeather');
    if (cached && (Date.now() - cached.time < 10 * 60 * 1000)) {
      that.applyWeather(cached);
    }

    // 直接使用固定坐标（新亨镇），不再请求用户定位
    console.log('[天气] 使用固定位置：揭阳市新亨镇');
    that.fetchWeatherByCoord(that.LOCATION.lat, that.LOCATION.lon);
  },

  // 根据经纬度获取天气（和风天气 3天预报）
  fetchWeatherByCoord(lat, lon) {
    var that = this;

    // 和风天气免费订阅 API
    var key = '2AE3U3PG9X';
    var url = 'https://devapi.qweather.com/v7/weather/3d'
      + '?location=' + lon + ',' + lat
      + '&key=' + key;

    console.log('[天气] 请求URL:', url);

    wx.request({
      url: url,
      method: 'GET',
      timeout: 10000,
      success: function(res) {
        console.log('[天气] 响应状态:', res.statusCode);
        console.log('[天气] 预报数据:', JSON.stringify(res.data));

        if (res.statusCode === 200 && res.data && res.data.code === '200' && res.data.daily && res.data.daily.length > 0) {
          var today = res.data.daily[0];
          var todayMax = parseInt(today.tempMax);
          var todayMin = parseInt(today.tempMin);
          var iconCode = parseInt(today.iconDay);

          console.log('[天气] 今天: code=' + iconCode + ' ' + today.textDay + ' 最高' + todayMax + '° 最低' + todayMin + '°');

          var weatherData = {
            temperature: todayMax,         // 当天最高温
            temperatureMin: todayMin,       // 当天最低温
            weathercode: iconCode,           // 和风天气天气图标代码
            text: today.textDay,             // 天气文字描述
            time: Date.now()
          };
          wx.setStorageSync('cachedWeather', weatherData);
          that.applyWeather(weatherData);
        } else {
          console.warn('[天气] 数据异常，使用fallback');
          that.applyFallback();
        }
      },
      fail: function(err) {
        console.error('[天气] 请求失败:', err);
        wx.showToast({
          title: '天气获取失败，使用默认',
          icon: 'none',
          duration: 1500
        });
        that.applyFallback();
      }
    });
  },

  // 应用天气数据到页面
  applyWeather(weatherData) {
    var temp = weatherData.temperature;
    var code = weatherData.weathercode;
    var result = this.applyThemeByWeatherCode(code, temp);

    this.setData({
      weatherTemp: temp,
      weatherTempMin: weatherData.temperatureMin || temp,
      weatherDesc: weatherData.text || result.desc,  // 优先用和风天气文字描述
      weatherIcon: result.icon,
      travelAdvice: result.theme.advice,
      theme: {
        gradientStart: result.theme.gradientStart,
        gradientMiddle: result.theme.gradientMiddle,
        gradientEnd: result.theme.gradientEnd,
        boxShadowColor: result.theme.boxShadowColor,
        navBgColor: result.theme.navBgColor
      }
    });

    // 动态改变导航栏颜色（带过渡动画）
    wx.setNavigationBarColor({
      frontColor: '#ffffff',
      backgroundColor: result.theme.navBgColor,
      animation: { duration: 400, timingFunc: 'easeIn' }
    });
  },

  // 无天气数据时的默认展示
  applyFallback() {
    console.warn('[天气] 使用默认数据');
    this.applyWeather({
      temperature: 28,
      temperatureMin: 24,
      weathercode: 100
    });
  },

>>>>>>> Stashed changes
  // ==================== 页面跳转 ====================

  // 未开发功能提示弹窗（替代所有导航功能）
  onPendingFeatureTap: function() {
    wx.showToast({
      title: '该功能待开发',
      icon: 'none',
      duration: 2000
    });
  },

  // 便民服务浏览（跳转到便民设施详情页）
  onServiceBrowseTap: function() {
    wx.navigateTo({ url: '/pages/map/map' });
  },

  // 便民服务单项查看详情
  onServiceDetailTap: function(event) {
    var id = event.currentTarget.dataset.id || 'service-parking';
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id });
  },

  onRoutesTap: function() {
    wx.navigateTo({ url: '/pages/routes/routes' });
  },

  onCategoryTap: function(event) {
    var type = event.currentTarget.dataset.type || 'food';
    wx.navigateTo({ url: '/pages/category/category?type=' + type });
  },

  onDetailTap: function(event) {
    var id = event.currentTarget.dataset.id || 'shop-guotiao';
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id });
  },

  onBannerTap: function(event) {
    var linkType = event.currentTarget.dataset.linktype;
    var linkId = event.currentTarget.dataset.linkid;
    if (linkType === 'shop' || linkType === 'product') {
      if (linkId) {
        wx.navigateTo({ url: '/pages/detail/detail?id=' + linkId });
      }
    }
  },

  onActivityDetailTap: function(event) {
    var id = event.currentTarget.dataset.id || 'paint';
    wx.navigateTo({ url: '/pages/activity/activity?id=' + id });
  },

  onReserveTap: function(event) {
    var id = event.currentTarget.dataset.id || 'paint';
    var activity = this.data.activities.find(function(item) { return item.id === id; });
    if (!activity || activity.used) return;
    wx.navigateTo({
      url: '/pages/booking-form/booking-form?id=' + activity.id
        + '&title=' + encodeURIComponent(activity.title)
        + '&remain=' + encodeURIComponent(activity.remain)
    });
  },

  // ==================== 问卷弹窗 ====================

  // 检查是否有最新已发布问卷，弹窗提醒用户填写
  checkLatestSurvey: function() {
    var that = this;
    // 先检查是否已关闭过该弹窗（本次会话内不再重复弹出）
    var dismissedId = wx.getStorageSync('survey_modal_dismissed');
    // 查询最新一条已发布的问卷
    db.query('surveys', {
      where: { status: 'published' },
      orderBy: 'createTime desc',
      limit: 1
    }).then(function(list) {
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
    }).catch(function(err) {
      console.error('[home] 问卷弹窗查询失败:', err);
    });
  },

  // 点击"去填写" → 跳转问卷填写页
  onSurveyGoTap: function() {
    var id = this.data.surveyModal.id;
    this.setData({ 'surveyModal.show': false });
    if (id) {
      wx.navigateTo({ url: '/pages/survey-answer/survey-answer?id=' + id });
    }
  },

  // 点击"暂不填写" → 关闭弹窗，记录已关闭的问卷ID（本次会话不再弹出）
  onSurveyDismissTap: function() {
    var id = this.data.surveyModal.id;
    this.setData({ 'surveyModal.show': false });
    // 记录用户已关闭的问卷ID，避免每次进首页都弹出同一个问卷
    if (id) {
      wx.setStorageSync('survey_modal_dismissed', id);
    }
  }
});
