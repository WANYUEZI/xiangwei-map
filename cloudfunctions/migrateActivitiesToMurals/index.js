const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const SOURCE = 'content_activities';
  const TARGET = 'content_murals';

  try {
    // 1. 读取旧集合全部数据
    const { data: oldList } = await db.collection(SOURCE).limit(1000).get();

    if (!oldList || oldList.length === 0) {
      return { code: 0, message: '旧集合没有数据，无需迁移', migrated: 0, skipped: 0 };
    }

    let migrated = 0;
    let skipped = 0;

    for (const item of oldList) {
      const id = item.id || item._id;
      if (!id) {
        skipped++;
        continue;
      }

      // 2. 检查目标集合是否已有该记录（按 id 去重）
      const exist = await db.collection(TARGET).where({ id }).count();
      if (exist.total > 0) {
        skipped++;
        continue;
      }

      // 3. 字段映射：activity -> mural
      const newDoc = {
        id: id,
        title: item.title || item.name || '',
        name: item.name || item.title || '',
        location: item.location || '',
        time: item.time || '',
        remain: item.remain || '',
        desc: item.intro || item.desc || '',
        sort: typeof item.sort === 'number' ? item.sort : 999,
        status: item.status || 'active',
        coverImage: item.coverImage || item.image || '',
        images: item.images || [],
        createTime: item.createTime || new Date(),
        updateTime: item.updateTime || new Date()
      };

      await db.collection(TARGET).add({ data: newDoc });
      migrated++;
    }

    return { code: 0, message: '迁移完成', migrated, skipped, total: oldList.length };
  } catch (err) {
    return { code: -1, message: err.message || String(err) };
  }
};
