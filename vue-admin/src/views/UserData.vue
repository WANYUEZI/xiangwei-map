<template>
  <div>
    <div class="page-header">
      <span class="count-info" v-if="list.length">共 {{ list.length }} 条记录</span>
      <button class="btn btn-outline btn-sm" @click="loadList">刷新</button>
    </div>

    <div class="table-container">
      <div class="toolbar">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input v-model="keyword" placeholder="搜索..." />
        </div>
        <div class="toolbar-actions" v-if="currentType === 'bookings'">
          <select
            v-model="statusFilter"
            style="padding: 6px 12px; border: 1px solid var(--border); border-radius: 4px; font-size: 13px"
          >
            <option value="">全部状态</option>
            <option value="pending">待确认</option>
            <option value="confirmed">已确认</option>
            <option value="done">已完成</option>
            <option value="cancelled">已取消</option>
          </select>
        </div>
      </div>

      <table v-if="filteredList.length">
        <thead>
          <tr>
            <template v-if="currentType === 'bookings'">
              <th>活动/项目</th>
              <th>预约人</th>
              <th>手机号</th>
              <th>时间</th>
              <th>状态</th>
              <th>操作</th>
            </template>
            <template v-else-if="currentType === 'reviews'">
              <th>评价内容</th>
              <th>评分</th>
              <th>用户</th>
              <th>时间</th>
              <th>操作</th>
            </template>
            <template v-else-if="currentType === 'feedback'">
              <th>反馈内容</th>
              <th>用户</th>
              <th>时间</th>
              <th>状态</th>
              <th>操作</th>
            </template>
            <template v-else-if="currentType === 'buyList'">
              <th>商品名称</th>
              <th>用户</th>
              <th>时间</th>
            </template>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredList" :key="item._id">
            <!-- 预约 -->
            <template v-if="currentType === 'bookings'">
              <td>
                <div style="font-weight: 500">{{ item.activity || item.title || '-' }}</div>
                <div v-if="item.note" style="font-size: 11px; color: var(--text-light)">{{ item.note }}</div>
              </td>
              <td>{{ item.name || item.userName || '-' }}</td>
              <td>{{ item.phone || '-' }}</td>
              <td style="font-size: 12px">{{ formatTime(item.time || item.createTime) }}</td>
              <td>
                <span class="status-tag" :class="statusClass(item.status)">
                  {{ statusText(item.status) }}
                </span>
              </td>
              <td>
                <div class="actions-cell">
                  <button
                    v-if="item.status === 'pending'"
                    class="btn btn-success btn-xs"
                    @click="updateBooking(item, 'confirmed')"
                  >
                    确认
                  </button>
                  <button
                    v-if="item.status === 'confirmed'"
                    class="btn btn-outline btn-xs"
                    @click="updateBooking(item, 'done')"
                  >
                    完成
                  </button>
                  <button
                    v-if="item.status !== 'cancelled' && item.status !== 'done'"
                    class="btn btn-danger btn-xs"
                    @click="updateBooking(item, 'cancelled')"
                  >
                    取消
                  </button>
                </div>
              </td>
            </template>

            <!-- 评价 -->
            <template v-else-if="currentType === 'reviews'">
              <td>
                <div class="cell-limited" style="max-width: 300px">{{ item.content || item.text || '-' }}</div>
                <div v-if="item.target" style="font-size: 11px; color: var(--text-light)">
                  评价对象: {{ item.target }}
                </div>
              </td>
              <td>
                <span style="color: var(--accent)">★ {{ item.score || item.rating || '-' }}</span>
                <span v-if="item.likes" style="font-size: 11px; color: var(--text-light); margin-left: 6px"
                  >👍{{ item.likes }}</span
                >
              </td>
              <td>{{ item.userName || item.nickname || '匿名' }}</td>
              <td style="font-size: 12px">{{ formatTime(item.time || item.createTime) }}</td>
              <td>
                <button class="btn btn-danger btn-xs" @click="deleteReview(item)">删除</button>
              </td>
            </template>

            <!-- 反馈 -->
            <template v-else-if="currentType === 'feedback'">
              <td>
                <div class="cell-limited" style="max-width: 300px">{{ item.content || item.text || '-' }}</div>
                <div v-if="item.reply" style="font-size: 11px; color: var(--info); margin-top: 2px">
                  回复: {{ item.reply }}
                </div>
              </td>
              <td>{{ item.userName || '匿名' }}</td>
              <td style="font-size: 12px">{{ formatTime(item.time || item.createTime) }}</td>
              <td>
                <span class="status-tag" :class="item.status === 'done' ? 'status-done' : 'status-pending'">
                  {{ item.status === 'done' ? '已处理' : '待处理' }}
                </span>
              </td>
              <td>
                <div class="actions-cell">
                  <button v-if="item.status !== 'done'" class="btn btn-success btn-xs" @click="markFeedback(item)">
                    标记已处理
                  </button>
                </div>
              </td>
            </template>

            <!-- 想买清单 -->
            <template v-else-if="currentType === 'buyList'">
              <td>
                <div style="font-weight: 500">{{ item.productName || item.name || '-' }}</div>
                <div v-if="item.note" style="font-size: 11px; color: var(--text-light)">{{ item.note }}</div>
              </td>
              <td>{{ item.userName || '匿名' }}</td>
              <td style="font-size: 12px">{{ formatTime(item.time || item.createTime) }}</td>
            </template>
          </tr>
        </tbody>
      </table>

      <div v-else-if="!loading" class="empty-state">
        <div class="empty-icon">📭</div>
        <p>暂无数据</p>
      </div>
      <div v-else class="loading-overlay">
        <span class="loading-spinner loading-spinner-dark"></span>
      </div>
    </div>

    <!-- 删除确认 -->
    <div v-if="showConfirm" class="confirm-overlay">
      <div class="confirm-dialog">
        <div class="confirm-icon">⚠️</div>
        <h3>确认删除</h3>
        <p>确定要删除这条评价吗？<br />此操作不可恢复。</p>
        <div class="confirm-actions">
          <button class="btn btn-outline" @click="showConfirm = false">取消</button>
          <button class="btn btn-danger-solid" @click="doDeleteReview">确认删除</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, inject } from 'vue';
import { callAPI } from '../api/cloudbase.js';

const emit = defineEmits(['toast']);
const tab = inject('tab', ref('bookings'));

const list = ref([]);
const loading = ref(false);
const keyword = ref('');
const statusFilter = ref('');
const showConfirm = ref(false);
const confirmItem = ref(null);

const typeActions = {
  bookings: 'bookings',
  reviews: 'reviews',
  feedback: 'feedback',
  buyList: 'buyList'
};

const currentType = ref('');

const filteredList = computed(() => {
  if (!keyword.value && !statusFilter.value) return list.value;
  let result = list.value;
  if (keyword.value) {
    const kw = keyword.value.toLowerCase();
    result = result.filter((item) => JSON.stringify(item).toLowerCase().includes(kw));
  }
  if (statusFilter.value && currentType.value === 'bookings') {
    result = result.filter((item) => item.status === statusFilter.value);
  }
  return result;
});

watch(
  tab,
  (val) => {
    if (typeActions[val]) {
      currentType.value = val;
      loadList();
    }
  },
  { immediate: true }
);

function formatTime(ts) {
  if (!ts) return '-';
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function statusClass(status) {
  const map = {
    pending: 'status-pending',
    confirmed: 'status-confirmed',
    done: 'status-done',
    cancelled: ''
  };
  return map[status] || '';
}

function statusText(status) {
  const map = {
    pending: '待确认',
    confirmed: '已确认',
    done: '已完成',
    cancelled: '已取消'
  };
  return map[status] || status || '未知';
}

async function loadList() {
  if (!currentType.value) return;
  loading.value = true;
  try {
    const res = await callAPI({ action: typeActions[currentType.value], limit: 100 });
    if (res.code === 0) {
      list.value = res.data || [];
    } else {
      emit('toast', { type: 'error', msg: res.msg || '加载失败' });
    }
  } catch (e) {
    emit('toast', { type: 'error', msg: '加载失败: ' + e.message });
  }
  loading.value = false;
}

async function updateBooking(item, status) {
  try {
    const res = await callAPI({
      action: 'updateBooking',
      id: item._id,
      status
    });
    if (res.code === 0) {
      emit('toast', { type: 'success', msg: '状态已更新' });
      loadList();
    } else {
      emit('toast', { type: 'error', msg: res.msg });
    }
  } catch (e) {
    emit('toast', { type: 'error', msg: e.message });
  }
}

function deleteReview(item) {
  confirmItem.value = item;
  showConfirm.value = true;
}

async function doDeleteReview() {
  try {
    const res = await callAPI({ action: 'deleteReview', id: confirmItem.value._id });
    if (res.code === 0) {
      emit('toast', { type: 'success', msg: '已删除评价' });
      showConfirm.value = false;
      loadList();
    } else {
      emit('toast', { type: 'error', msg: res.msg });
    }
  } catch (e) {
    emit('toast', { type: 'error', msg: e.message });
  }
}

async function markFeedback(item) {
  try {
    const res = await callAPI({
      action: 'updateFeedback',
      id: item._id,
      status: 'done'
    });
    if (res.code === 0) {
      emit('toast', { type: 'success', msg: '已标记为已处理' });
      loadList();
    } else {
      emit('toast', { type: 'error', msg: res.msg });
    }
  } catch (e) {
    emit('toast', { type: 'error', msg: e.message });
  }
}
</script>
