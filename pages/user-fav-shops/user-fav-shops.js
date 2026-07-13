const db = require('../../utils/cloud-db.js');

Page({
  data: {
    favList: []
  },

  onShow() {
    this.loadFavList();
  },

  loadFavList() {
    var that = this;
    db.query('fav_shops', { orderBy: 'createTime desc' }).then(function(list) {
      var favList = list.map(function(item) {
        return {
          id: item._id,
          shopId: item.shopId || '',
          title: item.title || '未知店铺',
          tag: item.tag || '',
          desc: item.desc || '',
          coverClass: item.coverClass || '',
          coverText: item.coverText || '',
          addedTime: new Date(item.createTime).getTime()
        };
      });
      that.setData({ favList: favList });
    }).catch(function(err) {
      console.error('[user-fav-shops] 加载收藏列表失败:', err);
    });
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
    var that = this;
    wx.showModal({
      title: '确认取消收藏',
      content: '确定要取消收藏该店铺吗？',
      success: function(res) {
        if (res.confirm) {
          db.remove('fav_shops', id).then(function() {
            wx.showToast({ title: '已取消收藏', icon: 'success' });
            var favList = that.data.favList.filter(function(item) {
              return item.id !== id;
            });
            that.setData({ favList: favList });
          }).catch(function() {
            wx.showToast({ title: '取消失败', icon: 'none' });
          });
        }
      }
    });
  }
});
