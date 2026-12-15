// cloudfunctions/addReview/index.js
// Add a review. Images may be passed as existing fileIDs or compressed base64 files.
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

function safeExt(ext) {
  const value = String(ext || 'jpg')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(value) ? value : 'jpg';
}

function cleanBase64(value) {
  return String(value || '').replace(/^data:image\/\w+;base64,/, '');
}

async function collectImages(event, openid) {
  const images = [];
  (event.images || []).forEach((item) => {
    if (typeof item === 'string' && item) images.push(item);
  });

  const files = Array.isArray(event.imageFiles) ? event.imageFiles : [];
  for (let i = 0; i < files.length && images.length < 3; i++) {
    const file = files[i];
    if (!file) continue;
    if (typeof file === 'string') {
      images.push(file);
      continue;
    }
    if (file.fileID) {
      images.push(file.fileID);
      continue;
    }
    if (file.url) {
      images.push(file.url);
      continue;
    }
    if (file.base64) {
      const ext = safeExt(file.ext);
      const cloudPath = 'reviews/' + (openid || 'anonymous') + '_' + Date.now() + '_' + i + '.' + ext;
      const upload = await cloud.uploadFile({
        cloudPath,
        fileContent: Buffer.from(cleanBase64(file.base64), 'base64')
      });
      images.push(upload.fileID);
    }
  }
  return images.slice(0, 3);
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  try {
    if (!event.target || !event.text) {
      return { code: -1, data: null, msg: '请填写评价目标和内容' };
    }

    if (event.text.length > 500) {
      return { code: -1, data: null, msg: '评价内容不能超过500字' };
    }

    const images = await collectImages(event, openid);
    const result = await db.collection('reviews').add({
      data: {
        _openid: openid,
        target: event.target,
        score: event.score || 5,
        text: event.text,
        images,
        likes: 0,
        createTime: db.serverDate()
      }
    });

    return {
      code: 0,
      data: { _id: result._id },
      msg: '评价成功'
    };
  } catch (err) {
    console.error('[addReview] failed:', err);
    return {
      code: -1,
      data: null,
      msg: '评价提交失败：' + ((err && (err.message || err.errMsg)) || '未知错误')
    };
  }
};
