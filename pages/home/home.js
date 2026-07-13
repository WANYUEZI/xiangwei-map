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
    // ====== 天气相关 ======
    weatherTemp: '--',
    weatherTempMin: '--',
    weatherDesc: '加载中...',
    weatherCode: '0',   // WMO 天气代码
    weatherIcon: '☀️',  // 天气图标
    weatherLocation: '新亨镇',  // 固定位置名称
    travelAdvice: '加载中...',
    // 动态主题色（根据天气自动切换）
    theme: {
      gradientStart: '#2f6b4f',
      gradientMiddle: '#356b55',
      gradientEnd: '#d79a41',
      boxShadowColor: 'rgba(47, 107, 79, 0.26)',
      navBgColor: '#2f6b4f'
    },

    stats: [
      { value: "12", label: "本地老店" },
      { value: "6", label: "墙绘点位" },
      { value: "4", label: "亲子活动" }
    ],
    quickEntries: [
      { icon: "食", title: "美食探店", desc: "粿条汤/手工面/鼎了粿", type: "food" },
      { icon: "农", title: "农产品", desc: "特产图文与直播广告", type: "farm" },
      { icon: "停", title: "便民服务", desc: "停车/充电/洗手间", type: "service" },
      { icon: "画", title: "墙绘打卡", desc: "导航点位与晒图活动", type: "mural" }
    ],
    banners: [],
    shops: [
      {
        name: "阿婆粿条汤",
        coverText: "粿汤",
        tag: "老店 32 年",
        score: "4.8",
        starFills: ["100%", "100%", "100%", "100%", "80%"],
        desc: "清甜骨汤、现切粿条，适合作为清晨第一站。",
        coverClass: "shop-card__photo--gold",
        images: [],
        id: "shop-guotiao"
      },
      {
        name: "古巷手工面",
        coverText: "手面",
        tag: "非遗手作",
        score: "4.7",
        starFills: ["100%", "100%", "100%", "100%", "70%"],
        desc: "开放式揉面窗口，适合拍摄短视频和亲子体验。",
        coverClass: "shop-card__photo--green",
        images: [],
        id: "shop-noodle"
      }
    ],
    farmProducts: [
      { name: "坪埔竹笋", label: "淘宝在售", colorClass: "product-card--red", id: "farm-bamboo-shoots" },
      { name: "新亨菜脯", label: "淘宝在售", colorClass: "product-card--green", id: "farm-vegetable" },
      { name: "仙美冬菜", label: "淘宝在售", colorClass: "product-card--gold", id: "farm-dongcai" },
      { name: "仙美金桔油", label: "淘宝在售", colorClass: "product-card--red", id: "farm-oil" },
      { name: "仙美乌榄", label: "淘宝在售", colorClass: "product-card--green", id: "farm-wulan" },
      { name: "硕联糖葱薄饼", label: "淘宝在售", colorClass: "product-card--gold", id: "farm-cookie" },
    ],
    // 精选农产品轮播（带照片占位区）
    featuredProducts: [
      {
        name: "新亨菜脯",
        desc: "非遗工艺，潮汕肠胃守护神",
        emoji: "🥒",
        gradient: "linear-gradient(135deg, #5a7a3a, #8ba85c)",
        id: "farm-vegetable"
      },
      {
        name: "硕联糖葱薄饼",
        desc: "百年传承，甜而不腻",
        emoji: "🥞",
        gradient: "linear-gradient(135deg, #d49a3a, #e8c06a)",
        id: "farm-cookie"
      },
      {
        name: "坪埔竹笋",
        desc: "鲜嫩脆爽，山间好味",
        emoji: "🎋",
        gradient: "linear-gradient(135deg, #6b8f5e, #9abf88)",
        id: "farm-bamboo-shoots"
      }
    ],
    services: [
      { name: "停车场", count: "3处", id: "service-parking", images: [] },
      { name: "充电桩", count: "8个", id: "service-charging", images: [] },
      { name: "洗手间", count: "5处", id: "service-restroom", images: [] },
      { name: "便利超市", count: "2家", id: "service-shop", images: [] }
    ],
    routes: [
      {
        title: "半日人文古迹游",
        meta: "蓝田书院 → 凤山寺 → 硕和村古巷",
        duration: "3.5小时",
        id: "route-half-day"
      },
      {
        title: "亲子研学一日游",
        meta: "五房山竹林 → 英花村墙绘 → 糖葱薄饼手作",
        duration: "5小时",
        id: "route-family"
      },
      {
        title: "美食寻味路线",
        meta: "粿条汤老店 → 仙美村菜脯 → 山货展销",
        duration: "2.5小时",
        id: "route-food"
      },
      {
        title: "民俗深度体验（正月）",
        meta: "硕联摆猪羊 → 凤社迎老爷 → 英歌巡游",
        duration: "全天",
        id: "route-folk"
      }
    ],
    activities: [
      { title: "亲子墙绘上色", time: "周六 10:00", remain: "剩余 8 位", id: "paint", used: false },
      { title: "农田沉浸研学", time: "周日 14:30", remain: "剩余 12 位", id: "study", used: false }
    ],
    // ====== 问卷弹窗 ======
    surveyModal: {
      show: false,
      id: '',
      title: '',
      desc: '',
      questionCount: 0
    }
  },

  // ==================== WMO 天气代码 → 主题映射 ====================
  // WMO 代码标准：https://open-meteo.com/en/docs  → current_weathercodes
  // 0 晴 | 1-3 多云/阴 | 45/48 雾 | 51-67 毛毛雨/雨 | 71-77 雪 | 80-82 阵雨 | 95-99 雷暴

  applyThemeByWeatherCode(weatherCode, temp) {
    var t = parseInt(temp) || 25;
    var code = parseInt(weatherCode) || 0;

    // 天气图标映射
    var iconMap = {
      0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️',
      45: '🌫️', 48: '🌫️',
      51: '🌦️', 53: '🌦️', 55: '🌧️',
      61: '🌧️', 63: '🌧️', 65: '🌧️', 66: '🌨️', 67: '🌨️',
      71: '🌨️', 73: '❄️', 75: '❄️', 77: '🌨️',
      80: '🌦️', 81: '🌧️', 82: '🌧️',
      85: '🌨️', 86: '❄️',
      95: '⛈️', 96: '⛈️', 99: '⛈️'
    };

    // 天气描述映射
    var descMap = {
      0: '晴', 1: '大部晴朗', 2: '多云', 3: '阴',
      45: '雾', 48: '雾',
      51: '小雨', 53: '小雨', 55: '中雨',
      61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '冻雨',
      71: '小雪', 73: '中雪', 75: '大雪', 77: '米雪',
      80: '阵雨', 81: '阵雨', 82: '暴雨',
      85: '阵雪', 86: '暴雪',
      95: '雷阵雨', 96: '雷阵雨', 99: '雷暴'
    };

    // ====== 主题色映射 ======
    var theme = {};

    if (code === 0) {
      // ☀️ 晴天 — 清新绿
      theme = {
        gradientStart: '#2f6b4f', gradientMiddle: '#356b55', gradientEnd: '#d79a41',
        boxShadowColor: 'rgba(47, 107, 79, 0.26)', navBgColor: '#2f6b4f',
        advice: t > 33 ? '高温' : (t < 5 ? '寒冷' : '适合出游')
      };
    } else if (code >= 1 && code <= 3) {
      // ⛅ 多云/阴 — 温暖橙绿
      theme = {
        gradientStart: '#3d7a5c', gradientMiddle: '#5a9e72', gradientEnd: '#d79a41',
        boxShadowColor: 'rgba(61, 122, 92, 0.22)', navBgColor: '#3d7a5c',
        advice: '适宜出行'
      };
    } else if (code === 45 || code === 48) {
      // 🌫️ 雾 — 灰黄
      theme = {
        gradientStart: '#9a9278', gradientMiddle: '#b5ada0', gradientEnd: '#d4c49a',
        boxShadowColor: 'rgba(154, 146, 120, 0.22)', navBgColor: '#9a9278',
        advice: '有雾，小心驾驶'
      };
    } else if (code >= 51 && code <= 59) {
      // 🌧️ 毛毛雨/小雨 — 淡蓝
      theme = {
        gradientStart: '#6ba3cf', gradientMiddle: '#8bbce3', gradientEnd: '#d4b87a',
        boxShadowColor: 'rgba(107, 163, 207, 0.22)', navBgColor: '#6ba3cf',
        advice: '小雨，记得带伞'
      };
    } else if (code >= 61 && code <= 69) {
      // 🌧️ 雨 (中/大) — 蓝灰
      theme = {
        gradientStart: '#6b8fb5', gradientMiddle: '#8daac9', gradientEnd: '#c4ae85',
        boxShadowColor: 'rgba(107, 143, 181, 0.24)', navBgColor: '#6b8fb5',
        advice: code >= 65 ? '大雨，建议室内' : '中雨，带好雨具'
      };
    } else if (code >= 71 && code <= 77) {
      // ❄️ 雪 — 冷蓝白
      theme = {
        gradientStart: '#8ca8c4', gradientMiddle: '#a8c4de', gradientEnd: '#d4cba8',
        boxShadowColor: 'rgba(140, 168, 196, 0.24)', navBgColor: '#8ca8c4',
        advice: t < 0 ? '严寒注意保暖' : '降雪，路滑慢行'
      };
    } else if (code >= 80 && code <= 82) {
      // 🌧️ 阵雨/暴雨 — 淡粉紫
      theme = {
        gradientStart: code >= 82 ? '#D48A9E' : '#8fa8c8',
        gradientMiddle: code >= 82 ? '#e0a5b5' : '#a8c0dc',
        gradientEnd: '#d9b08a',
        boxShadowColor: 'rgba(212, 138, 158, 0.28)',
        navBgColor: code >= 82 ? '#D48A9E' : '#8fa8c8',
        advice: code >= 82 ? '暴雨，不宜出游' : '阵雨，带伞出行'
      };
    } else if (code >= 85 && code <= 86) {
      // ❄️ 阵雪/暴雪
      theme = {
        gradientStart: '#7a9ab8', gradientMiddle: '#96b4d0', gradientEnd: '#d0c8a0',
        boxShadowColor: 'rgba(122, 154, 184, 0.24)', navBgColor: '#7a9ab8',
        advice: '暴雪，减少外出'
      };
    } else if (code >= 95 && code <= 99) {
      // ⛈️ 雷暴 — 蓝紫灰
      theme = {
        gradientStart: '#5a6e98', gradientMiddle: '#7b8db3', gradientEnd: '#b89b82',
        boxShadowColor: 'rgba(90, 110, 152, 0.26)', navBgColor: '#5a6e98',
        advice: '雷阵雨，注意安全'
      };
    } else {
      // 默认
      theme = {
        gradientStart: '#2f6b4f', gradientMiddle: '#356b55', gradientEnd: '#d79a41',
        boxShadowColor: 'rgba(47, 107, 79, 0.26)', navBgColor: '#2f6b4f',
        advice: '适合出游'
      };
    }

    return {
      theme: theme,
      icon: iconMap[code] || '🌤️',
      desc: descMap[code] || '未知'
    };
  },

  onShow() {
    this.fetchWeather();
    this.fetchCloudContent(); // 从云数据库同步内容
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
      }
    }).catch(function() {});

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
      }
    }).catch(function() {});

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
      }
    }).catch(function() {});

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
      }
    }).catch(function() {});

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
      }
    }).catch(function() {});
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

  // 根据经纬度获取天气
  fetchWeatherByCoord(lat, lon) {
    var that = this;

    // 使用每日预报 API（反映整天天气，而非瞬时）
    // daily=weather_code 返回当天主导天气代码
    // daily=temperature_2m_max,temperature_2m_min 返回当天最高/最低温
    var url = 'https://api.open-meteo.com/v1/forecast'
      + '?latitude=' + lat
      + '&longitude=' + lon
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min'
      + '&timezone=auto';

    console.log('[天气] 请求URL:', url);

    wx.request({
      url: url,
      method: 'GET',
      timeout: 10000,
      success: function(res) {
        console.log('[天气] 响应状态:', res.statusCode);
        console.log('[天气] 每日预报:', JSON.stringify(res.data.daily));

        if (res.statusCode === 200 && res.data && res.data.daily) {
          var daily = res.data.daily;
          var todayCode = daily.weather_code[0];
          var todayMax = Math.round(daily.temperature_2m_max[0]);
          var todayMin = Math.round(daily.temperature_2m_min[0]);

          console.log('[天气] 今天: code=' + todayCode + ' 最高' + todayMax + '° 最低' + todayMin + '°');

          var weatherData = {
            temperature: todayMax,      // 当天最高温
            temperatureMin: todayMin,    // 当天最低温
            weathercode: todayCode,      // 当天主导天气代码
            time: Date.now()
          };
          wx.setStorageSync('cachedWeather', weatherData);
          that.applyWeather(weatherData);
        } else {
          console.warn('[天气] 每日数据异常，使用fallback');
          that.applyFallback();
        }
      },
      fail: function(err) {
        console.error('[天气] 请求失败:', err);
        // 常见原因：域名未配置 / 网络不通 / 超时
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
      weatherDesc: result.desc,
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
      weathercode: 0
    });
  },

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
