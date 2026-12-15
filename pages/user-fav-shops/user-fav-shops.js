const db = require('../../utils/cloud-db.js');

function getLocalFavs() {
  try {
    var favs = wx.getStorageSync('fav_shops') || [];
    return Array.isArray(favs) ? favs : [];
  } catch (e) {
    return [];
  }
}

function migrateLocalFavs(favs) {
  return favs
    .map(function (item) {
      if (typeof item === 'string') {
        return { shopId: item, title: '未知店铺', tag: '', desc: '', addedTime: Date.now() };
      }
      return item;
    })
    .filter(function (item) {
      return item && item.shopId;
    });
}

function saveLocalFavs(favs) {
  try {
    wx.setStorageSync('fav_shops', migrateLocalFavs(favs));
  } catch (e) {}
}

function isPlaceholderTitle(title) {
  if (!title) return true;
  return title === '未知店铺' || title === '未命名点位' || title === '本地特色点位';
}

function buildContact(item) {
  var contact = item.contact;
  if (!contact || typeof contact !== 'object') {
    contact = {};
    if (item.phone) contact.phone = item.phone;
    if (item.address) contact.address = item.address;
    if (item.wechat) contact.wechat = item.wechat;
    if (item.hours) contact.hours = item.hours;
  }
  var has = contact && (contact.phone || contact.address || contact.wechat || contact.hours);
  return has ? contact : null;
}

function fetchDetailForFav(shopId) {
  if (!shopId) return Promise.resolve(null);
  var collection;
  if (shopId.startsWith('shop-')) {
    collection = 'content_shops';
  } else if (shopId.startsWith('farm-') || shopId.startsWith('product-')) {
    collection = 'content_products';
  } else if (shopId.startsWith('route-')) {
    collection = 'content_routes';
  } else if (shopId.startsWith('service-') || shopId.startsWith('facility-')) {
    collection = 'content_facilities';
  } else if (
    shopId.startsWith('mural-') ||
    shopId.startsWith('activity-') ||
    shopId === 'paint' ||
    shopId === 'study'
  ) {
    collection = 'content_murals';
  } else {
    return Promise.resolve(null);
  }
  return db
    .query(collection, { where: { id: shopId } })
    .then(function (data) {
      if (!data || data.length === 0) return null;
      var item = data[0];
      return {
        title: item.name || item.title || '',
        tag: item.tag || item.coverTag || item.label || item.eyebrow || '',
        desc: item.desc || item.summary || item.description || item.coverSummary || '',
        contact: buildContact(item)
      };
    })
    .catch(function (err) {
      console.error('[user-fav-shops] 获取详情失败:', shopId, err);
      return null;
    });
}

function normalizeFavItem(item) {
  if (!item) return null;
  return {
    id: item._id || item.shopId || '',
    shopId: item.shopId || '',
    title: item.title || '未知店铺',
    tag: item.tag || '',
    desc: item.desc || '',
    coverClass: item.coverClass || '',
    coverText: item.coverText || (item.title ? item.title.charAt(0) : '店'),
    addedTime: new Date(item.createTime || item.addedTime || Date.now()).getTime()
  };
}

Page({
  data: {
    favList: []
  },

  onShow() {
    this.loadFavList();
  },

  loadFavList() {
    var that = this;
    var localFavs = migrateLocalFavs(getLocalFavs());

    // 先渲染本地收藏（保证离线/云库异常时也能看到）
    that.setData({
      favList: localFavs.map(normalizeFavItem).filter(function (i) {
        return i;
      })
    });

    // 再同步云端数据，合并后更新本地缓存
    db.query('fav_shops', { orderBy: 'createTime desc' })
      .then(function (list) {
        var merged = that.mergeFavList(localFavs, list || []);

        // 修复本地占位收藏：标题为未知店铺/未命名点位/本地特色点位时，去云端内容集合补全
        var placeholderIds = merged
          .filter(function (item) {
            return isPlaceholderTitle(item.title);
          })
          .map(function (item) {
            return item.shopId;
          });

        if (placeholderIds.length === 0) {
          saveLocalFavs(merged);
          that.setData({
            favList: merged.map(normalizeFavItem).filter(function (i) {
              return i;
            })
          });
          return;
        }

        Promise.all(placeholderIds.map(fetchDetailForFav)).then(function (results) {
          results.forEach(function (detail, idx) {
            if (!detail) return;
            var shopId = placeholderIds[idx];
            var item = merged.find(function (m) {
              return m.shopId === shopId;
            });
            if (item) {
              item.title = detail.title || item.title;
              item.tag = detail.tag || item.tag;
              item.desc = detail.desc || item.desc;
              item.contact = detail.contact || item.contact;
            }
          });
          saveLocalFavs(merged);
          that.setData({
            favList: merged.map(normalizeFavItem).filter(function (i) {
              return i;
            })
          });
        });
      })
      .catch(function (err) {
        console.error('[user-fav-shops] 加载云端收藏失败:', err);
      });
  },

  mergeFavList(localFavs, cloudList) {
    var map = {};
    localFavs.forEach(function (item) {
      if (item && item.shopId) {
        map[item.shopId] = Object.assign({}, item);
      }
    });
    cloudList.forEach(function (item) {
      if (item && item.shopId) {
        var existing = map[item.shopId] || {};
        map[item.shopId] = Object.assign({}, existing, item, {
          contact: item.contact || existing.contact
        });
      }
    });
    var result = [];
    Object.keys(map).forEach(function (key) {
      result.push(map[key]);
    });
    result.sort(function (a, b) {
      var t1 = new Date(a.createTime || a.addedTime || 0).getTime();
      var t2 = new Date(b.createTime || b.addedTime || 0).getTime();
      return t2 - t1;
    });
    return result;
  },

  // 点击收藏项 → 跳转到店铺详情页
  onFavTap(event) {
    var shopId = event.currentTarget.dataset.shopid;
    if (shopId) {
      wx.navigateTo({ url: '/pages/detail/detail?id=' + shopId });
    }
  },

  // 删除收藏
  onDeleteFav(event) {
    var id = event.currentTarget.dataset.id;
    var shopId = event.currentTarget.dataset.shopid;
    var that = this;
    wx.showModal({
      title: '确认取消收藏',
      content: '确定要取消收藏该店铺吗？',
      success: function (res) {
        if (res.confirm) {
          // 无论云端如何都先移除本地，确保界面一致
          that.removeLocalFav(shopId);
          var favList = that.data.favList.filter(function (item) {
            return item.shopId !== shopId;
          });
          that.setData({ favList: favList });

          // 如果 id 是云端 _id，再尝试删除云端记录
          if (id && id !== shopId) {
            db.remove('fav_shops', id)
              .then(function () {
                wx.showToast({ title: '已取消收藏', icon: 'success' });
              })
              .catch(function () {
                wx.showToast({ title: '已取消本地收藏', icon: 'success' });
              });
          } else {
            wx.showToast({ title: '已取消收藏', icon: 'success' });
          }
        }
      }
    });
  },

  removeLocalFav(shopId) {
    var favs = migrateLocalFavs(getLocalFavs());
    favs = favs.filter(function (f) {
      return f.shopId !== shopId;
    });
    saveLocalFavs(favs);
  }
});
