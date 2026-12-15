// utils/cloud-db.js
// 云数据库操作封装 — 所有页面统一调用此模块
//
// 设计原则：
//   读操作 → 前端直接调 wx.cloud.database()（速度快）
//   写操作 → 调云函数（安全、可鉴权、可做业务校验）
//
// 使用方式：
//   const db = require('../../utils/cloud-db.js')
//   db.query('reviews', { limit: 20 }).then(list => { ... })
//   db.callFunc('addReview', { text: '好吃' }).then(res => { ... })

// ==================== 读操作（前端直接读） ====================

function isCollectionNotFound(err) {
  const msg = String((err && (err.errMsg || err.message)) || err || '');
  return (
    (err && err.errCode === -502005) ||
    msg.indexOf('DATABASE_COLLECTION_NOT_EXIST') >= 0 ||
    msg.indexOf('collection not exists') >= 0 ||
    msg.indexOf('Db or Table not exist') >= 0
  );
}

function isOptionalCollection(collection) {
  return collection === 'fav_shops';
}

/**
 * Query collection records.
 * @param {string} collection  Collection name, for example 'bookings'
 * @param {object} options     { where, limit, orderBy, field }
 * @returns {Promise<Array>}   Query result list
 */
function query(collection, options = {}) {
  const db = wx.cloud.database();
  const _ = db.command;
  let q = db.collection(collection);

  // where 条件
  if (options.where) {
    q = q.where(options.where);
  }

  // 排序
  if (options.orderBy) {
    // orderBy: 'createTime desc' 或 ['createTime desc', 'score desc']
    const orders = Array.isArray(options.orderBy) ? options.orderBy : [options.orderBy];
    orders.forEach((o) => {
      const [field, direction] = o.split(' ');
      q = q.orderBy(field, direction || 'asc');
    });
  }

  // 限制条数
  if (options.limit) {
    q = q.limit(options.limit);
  }

  return q
    .get()
    .then((res) => res.data)
    .catch((err) => {
      if (isCollectionNotFound(err)) {
        if (!isOptionalCollection(collection)) {
          console.warn('[cloud-db] collection not found:', collection);
        }
        return [];
      }
      console.error('[cloud-db] query failed:', collection, err);
      return [];
    });
}

/**
 * 查询单条记录 by _id
 */
function getById(collection, id) {
  const db = wx.cloud.database();
  return db
    .collection(collection)
    .doc(id)
    .get()
    .then((res) => res.data)
    .catch((err) => {
      console.error('[cloud-db] getById 失败:', collection, id, err);
      return null;
    });
}

/**
 * 统计集合记录数
 */
function count(collection, where) {
  const db = wx.cloud.database();
  let q = db.collection(collection);
  if (where) {
    q = q.where(where);
  }
  return q
    .count()
    .then((res) => res.total)
    .catch((err) => {
      console.error('[cloud-db] count 失败:', collection, err);
      return 0;
    });
}

// ==================== 写操作（通过云函数） ====================

/**
 * 调用云函数（所有写操作统一走这里）
 * @param {string} name    云函数名，如 'addReview'
 * @param {object} data    传给云函数的参数
 * @returns {Promise<object>} 云函数返回结果
 */
function callFunc(name, data = {}) {
  return wx.cloud
    .callFunction({
      name: name,
      data: data
    })
    .then((res) => {
      if (res.result && res.result.code === 0) {
        return res.result.data;
      }
      console.error('[cloud-db] 云函数返回错误:', name, res.result);
      return Promise.reject(res.result);
    })
    .catch((err) => {
      console.error('[cloud-db] callFunction 失败:', name, err);
      return Promise.reject(err);
    });
}

// ==================== 前端直接写操作（仅限"仅创建者可读写"集合） ====================

/**
 * 直接添加记录到集合（适用于 buy_list 等"仅创建者可读写"权限的集合）
 * @param {string} collection  集合名
 * @param {object} data        记录数据（不含 _openid，由云端自动注入）
 * @returns {Promise<string>}  新记录的 _id
 */
function add(collection, data) {
  const db = wx.cloud.database();
  return db
    .collection(collection)
    .add({ data: data })
    .then((res) => {
      console.log('[cloud-db] add 成功:', collection, res._id);
      return res._id;
    })
    .catch((err) => {
      if (isCollectionNotFound(err) && isOptionalCollection(collection)) {
        return '';
      }
      console.error('[cloud-db] add failed:', collection, err);
      return Promise.reject(err);
    });
}

/**
 * 删除集合中的一条记录（仅能删除自己创建的记录）
 * @param {string} collection  集合名
 * @param {string} id          记录 _id
 * @returns {Promise<void>}
 */
function remove(collection, id) {
  const db = wx.cloud.database();
  return db
    .collection(collection)
    .doc(id)
    .remove()
    .then(() => {
      console.log('[cloud-db] remove 成功:', collection, id);
    })
    .catch((err) => {
      console.error('[cloud-db] remove 失败:', collection, id, err);
      return Promise.reject(err);
    });
}

/**
 * 更新集合中的一条记录（仅能更新自己创建的记录）
 * @param {string} collection  集合名
 * @param {string} id          记录 _id
 * @param {object} data        要更新的字段
 * @returns {Promise<void>}
 */
function update(collection, id, data) {
  const db = wx.cloud.database();
  return db
    .collection(collection)
    .doc(id)
    .update({ data: data })
    .then(() => {
      console.log('[cloud-db] update 成功:', collection, id);
    })
    .catch((err) => {
      console.error('[cloud-db] update 失败:', collection, id, err);
      return Promise.reject(err);
    });
}

// ==================== 云存储（图片上传） ====================

/**
 * 上传图片到云存储
 * @param {string} filePath  本地临时文件路径（wx.chooseMedia 返回的 tempFilePath）
 * @param {string} folder    存储目录，如 'reviews' / 'feedback'
 * @returns {Promise<string>} 云文件 ID（fileID）
 */
function uploadImage(filePath, folder) {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000);
  const cloudPath = folder + '/' + timestamp + '_' + random + '.png';

  return wx.cloud
    .uploadFile({
      cloudPath: cloudPath,
      filePath: filePath
    })
    .then((res) => {
      console.log('[cloud-db] 上传成功:', res.fileID);
      return res.fileID;
    })
    .catch((err) => {
      console.error('[cloud-db] 上传失败:', err);
      return Promise.reject(err);
    });
}

/**
 * 批量上传图片
 * @param {Array<string>} filePaths  本地文件路径数组
 * @param {string} folder            存储目录
 * @returns {Promise<Array<string>>} fileID 数组
 */
function uploadImages(filePaths, folder) {
  return Promise.all(filePaths.map((fp) => uploadImage(fp, folder)));
}
function isCloudFileID(fileID) {
  return typeof fileID === 'string' && fileID.indexOf('cloud://') === 0;
}

function getTempFileURL(fileID) {
  if (!isCloudFileID(fileID)) return Promise.resolve(fileID || '');

  return wx.cloud
    .getTempFileURL({
      fileList: [fileID]
    })
    .then((res) => {
      const file = res.fileList && res.fileList[0];
      return file && file.tempFileURL ? file.tempFileURL : fileID;
    })
    .catch((err) => {
      console.error('[cloud-db] getTempFileURL failed:', fileID, err);
      return fileID;
    });
}

function getTempFileURLs(fileIDs) {
  const cloudFiles = (fileIDs || []).filter(isCloudFileID);
  if (!cloudFiles.length) return Promise.resolve({});

  return wx.cloud
    .getTempFileURL({
      fileList: cloudFiles
    })
    .then((res) => {
      const urlMap = {};
      (res.fileList || []).forEach((file) => {
        if (file.fileID && file.tempFileURL) {
          urlMap[file.fileID] = file.tempFileURL;
        }
      });
      return urlMap;
    })
    .catch((err) => {
      console.error('[cloud-db] getTempFileURLs failed:', err);
      return {};
    });
}

/**
 * 删除云存储文件
 */
function compressLocalImage(filePath, quality) {
  if (!filePath || isCloudFileID(filePath) || /^https?:\/\//.test(filePath)) {
    return Promise.resolve(filePath || '');
  }
  if (!wx.compressImage) return Promise.resolve(filePath);

  return new Promise((resolve) => {
    wx.compressImage({
      src: filePath,
      quality: quality || 60,
      success: (res) => resolve(res.tempFilePath || filePath),
      fail: () => resolve(filePath)
    });
  });
}

function getFileExtension(filePath) {
  const matched = String(filePath || '').match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  const ext = matched ? matched[1].toLowerCase() : 'jpg';
  return ['jpg', 'jpeg', 'png', 'gif', 'webp'].indexOf(ext) >= 0 ? ext : 'jpg';
}

function readFileAsBase64(filePath) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath: filePath,
      encoding: 'base64',
      success: (res) => resolve(res.data),
      fail: reject
    });
  });
}

function prepareImagesForCloudFunction(filePaths, options = {}) {
  const quality = options.quality || 60;
  return Promise.all(
    (filePaths || []).map((filePath) => {
      if (!filePath) return Promise.resolve(null);
      if (isCloudFileID(filePath)) return Promise.resolve({ fileID: filePath });
      if (/^https?:\/\//.test(filePath)) return Promise.resolve({ url: filePath });

      return compressLocalImage(filePath, quality).then((compressedPath) => {
        return readFileAsBase64(compressedPath).then((base64) => ({
          base64: base64,
          ext: getFileExtension(compressedPath || filePath)
        }));
      });
    })
  ).then((files) => files.filter(Boolean));
}

function deleteFile(fileID) {
  if (!fileID) return Promise.resolve();
  return wx.cloud.deleteFile({ fileList: [fileID] });
}

// ==================== 用户身份 ====================

/**
 * 获取当前用户 openid（缓存到 globalData）
 */
function getOpenid() {
  const app = getApp();
  if (app.globalData.openid) {
    return Promise.resolve(app.globalData.openid);
  }

  return callFunc('getOpenid', {}).then((openid) => {
    app.globalData.openid = openid;
    return openid;
  });
}

// ==================== 导出 ====================

// 惰性获取数据库指令（避免 wx.cloud.init 之前就执行）
let _commandCache = null;
function getCommand() {
  if (!_commandCache) {
    _commandCache = wx.cloud.database().command;
  }
  return _commandCache;
}

module.exports = {
  // 读
  query,
  getById,
  count,
  // 写（云函数）
  callFunc,
  // 写（前端直接操作，仅限"仅创建者可读写"集合）
  add,
  remove,
  update,
  // 存储
  uploadImage,
  uploadImages,
  isCloudFileID,
  getTempFileURL,
  getTempFileURLs,
  prepareImagesForCloudFunction,
  deleteFile,
  // 身份
  getOpenid,
  // 数据库指令（用于构建查询条件，如 _.gt(now)）
  get _() {
    return getCommand();
  }
};
