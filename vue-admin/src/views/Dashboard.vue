<template>
  <div>
    <!-- 统计卡片 -->
    <div class="stat-grid">
      <div class="stat-card" v-for="item in stats" :key="item.label">
        <div class="stat-icon" :style="{ background: item.bg }">
          {{ item.icon }}
        </div>
        <div class="stat-info">
          <div class="stat-num">{{ item.count }}</div>
          <div class="stat-label">{{ item.label }}</div>
        </div>
      </div>
    </div>

    <!-- 连接信息 -->
    <div class="section-title">连接状态</div>
    <div class="table-container" style="margin-bottom: 24px">
      <table>
        <tr>
          <td style="width: 200px">云开发环境</td>
          <td><code>cloud1-d3gykjonf1d880e6e</code></td>
        </tr>
        <tr>
          <td>云函数</td>
          <td><code>adminWeb</code> ✓ 已部署</td>
        </tr>
        <tr>
          <td>内容集合</td>
          <td>
            <span v-for="c in collections" :key="c" class="status-tag status-active" style="margin-right: 6px">
              {{ c }}
            </span>
          </td>
        </tr>
      </table>
    </div>

    <!-- 快速入口 -->
    <div class="section-title">快速入口</div>
    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px">
      <div
        v-for="shortcut in shortcuts"
        :key="shortcut.label"
        style="
          background: #fff;
          border-radius: 8px;
          padding: 20px;
          box-shadow: var(--shadow);
          cursor: pointer;
          text-align: center;
          transition: transform 0.2s;
        "
        @click="$emit('toast', { type: 'info', msg: '请在左侧菜单点击进入' })"
        @mouseenter="$event.target.style.transform = 'translateY(-2px)'"
        @mouseleave="$event.target.style.transform = ''"
      >
        <div style="font-size: 32px; margin-bottom: 8px">{{ shortcut.icon }}</div>
        <div style="font-size: 14px; font-weight: 600">{{ shortcut.label }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { callAPI } from '../api/cloudbase.js';

const emit = defineEmits(['toast']);

const stats = ref([
  { label: '美食探店', count: '-', icon: '🍜', bg: '#fff3e6' },
  { label: '农产品', count: '-', icon: '🌾', bg: '#e6f7ee' },
  { label: '文旅路线', count: '-', icon: '🗺️', bg: '#e6f0ff' },
  { label: '便民设施', count: '-', icon: '🏪', bg: '#f0e6ff' },
  { label: '墙绘活动', count: '-', icon: '🎨', bg: '#ffe6e6' },
  { label: '预约记录', count: '-', icon: '📋', bg: '#e6f7ee' },
  { label: '用户评价', count: '-', icon: '⭐', bg: '#fff8e6' },
  { label: '反馈信息', count: '-', icon: '💬', bg: '#e6f0ff' }
]);

const collections = ['content_shops', 'content_products', 'content_routes', 'content_facilities', 'content_murals'];

const shortcuts = [
  { icon: '🍜', label: '添加美食店铺' },
  { icon: '🌾', label: '添加农产品' },
  { icon: '🗺️', label: '添加文旅路线' },
  { icon: '🎨', label: '添加墙绘活动' }
];

onMounted(async () => {
  try {
    const res = await callAPI({ action: 'stats' });
    if (res.code === 0 && res.data) {
      const d = res.data;
      const cs = d.contentStats || {};
      const ds = d.dataStats || {};
      stats.value[0].count = cs.shops ?? 0;
      stats.value[1].count = cs.products ?? 0;
      stats.value[2].count = cs.routes ?? 0;
      stats.value[3].count = cs.facilities ?? 0;
      stats.value[4].count = cs.murals ?? 0;
      stats.value[5].count = ds.bookings ?? 0;
      stats.value[6].count = ds.reviews ?? 0;
      stats.value[7].count = ds.feedback ?? 0;
    }
  } catch (e) {
    emit('toast', { type: 'error', msg: '加载统计数据失败' });
  }
});
</script>
