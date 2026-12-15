<template>
  <div>
    <!-- 页头 -->
    <div class="page-header">
      <span class="count-info" v-if="list.length">共 {{ list.length }} 条记录</span>
      <div style="display: flex; gap: 8px">
        <button class="btn btn-ghost btn-sm" @click="loadList" v-if="loading">
          <span class="loading-spinner loading-spinner-dark"></span>
        </button>
        <button class="btn btn-primary" @click="openAdd">+ 新增</button>
      </div>
    </div>

    <!-- 搜索 -->
    <div class="table-container">
      <div class="toolbar">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input v-model="keyword" placeholder="搜索标题/名称..." @input="filterList" />
        </div>
        <div class="toolbar-actions">
          <button class="btn btn-outline btn-sm" @click="loadList">刷新</button>
        </div>
      </div>

      <!-- 列表 -->
      <table v-if="filteredList.length">
        <thead>
          <tr>
            <th>标题/名称</th>
            <th>状态</th>
            <th>排序</th>
            <th>更新时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredList" :key="item._id">
            <td>
              <div style="font-weight: 500">{{ item.title || item.name || '(未命名)' }}</div>
              <div v-if="item.tag || item.label" style="font-size: 11px; color: var(--text-light); margin-top: 2px">
                {{ item.tag || item.label }}
              </div>
            </td>
            <td>
              <span class="status-tag" :class="item.status === 'active' ? 'status-active' : ''">
                {{ item.status === 'active' ? '已上线' : '已下线' }}
              </span>
            </td>
            <td>{{ item.sort ?? 999 }}</td>
            <td style="font-size: 12px; color: var(--text-light)">
              {{ formatTime(item.updateTime) }}
            </td>
            <td>
              <div class="actions-cell">
                <button class="btn btn-outline btn-xs" @click="openEdit(item)">编辑</button>
                <button class="btn btn-danger btn-xs" @click="confirmDelete(item)">删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- 空状态 -->
      <div v-else-if="!loading" class="empty-state">
        <div class="empty-icon">📭</div>
        <p>暂无数据，点击右上角「新增」添加</p>
      </div>

      <!-- 加载中 -->
      <div v-else class="loading-overlay">
        <span class="loading-spinner loading-spinner-dark"></span>
      </div>
    </div>

    <!-- 新增/编辑弹窗 -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal">
        <div class="modal-header">
          <h3>{{ editing ? '编辑' : '新增' }}{{ typeLabel }}</h3>
          <button class="modal-close" @click="closeModal">×</button>
        </div>
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-group">
              <label>标题/名称 <span class="required">*</span></label>
              <input v-model="formData.title" placeholder="请输入名称" />
            </div>
            <div class="form-group">
              <label>标签</label>
              <input v-model="formData.tag" placeholder="如：老字号、必吃" />
            </div>
            <div class="form-group">
              <label>状态</label>
              <select v-model="formData.status">
                <option value="active">已上线</option>
                <option value="inactive">已下线</option>
              </select>
            </div>
            <div class="form-group">
              <label>排序（越小越靠前）</label>
              <input type="number" v-model.number="formData.sort" placeholder="999" />
            </div>
          </div>

          <div class="form-group">
            <label>简介/描述</label>
            <textarea v-model="formData.desc" placeholder="简短描述..."></textarea>
          </div>

          <!-- 类型特有字段 -->
          <template v-if="currentType === 'shop'">
            <div class="form-grid">
              <div class="form-group">
                <label>评分</label>
                <input v-model="formData.score" placeholder="如 4.5" />
              </div>
            </div>
            <div class="form-group">
              <label>详细介绍</label>
              <textarea
                v-model="formData.summary"
                placeholder="详细的故事/介绍..."
                style="min-height: 120px"
              ></textarea>
            </div>
            <!-- ====== 联系方式 ====== -->
            <div class="form-group">
              <label>联系方式 <span style="color: #999; font-size: 12px">（小程序详情页「联系商家」展示）</span></label>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label>电话</label>
                <input v-model="formData.contact.phone" placeholder="如 13812345678" />
              </div>
              <div class="form-group">
                <label>微信</label>
                <input v-model="formData.contact.wechat" placeholder="如 shop_wechat" />
              </div>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label>地址</label>
                <input v-model="formData.contact.address" placeholder="如 新亨镇古巷街12号" />
              </div>
              <div class="form-group">
                <label>营业时间</label>
                <input v-model="formData.contact.hours" placeholder="如 08:00-20:00" />
              </div>
            </div>
          </template>

          <template v-if="currentType === 'product'">
            <div class="form-grid">
              <div class="form-group">
                <label>标签</label>
                <input v-model="formData.label" placeholder="如：淘宝在售" />
              </div>
              <div class="form-group">
                <label>封面摘要</label>
                <input v-model="formData.coverSummary" placeholder="一句话描述" />
              </div>
            </div>
            <div class="form-group">
              <label>产品介绍</label>
              <textarea v-model="formData.summary" placeholder="详细的产品介绍..." style="min-height: 120px"></textarea>
            </div>
          </template>

          <template v-if="currentType === 'route'">
            <div class="form-group">
              <label>时长</label>
              <input v-model="formData.duration" placeholder="如 半天/3小时" />
            </div>
            <div class="form-group">
              <label>途经点（每行一个）</label>
              <textarea v-model="stopsText" placeholder="第一站&#10;第二站&#10;第三站"></textarea>
            </div>
            <div class="form-group">
              <label>路线亮点</label>
              <textarea v-model="formData.highlight" placeholder="路线特色/亮点..."></textarea>
            </div>
          </template>

          <template v-if="currentType === 'facility'">
            <div class="form-grid">
              <div class="form-group">
                <label>类型</label>
                <select v-model="formData.facilityType">
                  <option value="">请选择</option>
                  <option value="parking">停车场</option>
                  <option value="charging">充电桩</option>
                  <option value="toilet">洗手间</option>
                  <option value="market">超市/市场</option>
                  <option value="hospital">医院/诊所</option>
                  <option value="other">其他</option>
                </select>
              </div>
              <div class="form-group">
                <label>数量</label>
                <input v-model="formData.count" placeholder="如 3个" />
              </div>
            </div>
          </template>

          <template v-if="currentType === 'mural'">
            <div class="form-grid">
              <div class="form-group">
                <label>位置</label>
                <input v-model="formData.location" placeholder="如：英花村稻田旁" />
              </div>
              <div class="form-group">
                <label>活动/开放时间</label>
                <input v-model="formData.time" placeholder="如：周六 10:00 / 全天开放" />
              </div>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label>剩余名额</label>
                <input v-model="formData.remain" placeholder="如：剩余 8 位（不限留空）" />
              </div>
            </div>
            <div class="form-group">
              <label>活动详情/描述</label>
              <textarea
                v-model="formData.summary"
                placeholder="活动详细介绍或墙绘描述..."
                style="min-height: 120px"
              ></textarea>
            </div>
          </template>

          <div class="form-group">
            <label>图片链接</label>
            <textarea
              v-model="imagesText"
              placeholder="每行一个图片 URL，第一张为封面"
              style="min-height: 80px"
            ></textarea>
            <div class="hint">每行输入一个图片 URL，小程序端将显示第一张为封面，详情页轮播所有图片</div>
            <div class="image-preview-row" v-if="formData.images && formData.images.length">
              <img v-for="(img, idx) in formData.images" :key="idx" :src="img" class="image-preview-thumb" />
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" @click="closeModal">取消</button>
          <button class="btn btn-primary" @click="saveData" :disabled="saving">
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 删除确认 -->
    <div v-if="showConfirm" class="confirm-overlay">
      <div class="confirm-dialog">
        <div class="confirm-icon">⚠️</div>
        <h3>确认删除</h3>
        <p>
          确定要删除「<strong>{{ confirmItem?.title || confirmItem?.name }}</strong
          >」吗？<br />此操作不可恢复，删除后小程序端将同步消失。
        </p>
        <div class="confirm-actions">
          <button class="btn btn-outline" @click="showConfirm = false">取消</button>
          <button class="btn btn-danger-solid" @click="doDelete" :disabled="deleting">
            {{ deleting ? '删除中...' : '确认删除' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { getCurrentInstance } from 'vue';
import { callAPI } from '../api/cloudbase.js';

const instance = getCurrentInstance();
const emit = defineEmits(['toast']);

const props = defineProps({});

// 从路由/父组件获取当前内容类型
const currentType = ref('');

// 获取当前 tab
import { useAttrs } from 'vue';
const attrs = useAttrs();

// 通过 inject 获取 tab
import { inject } from 'vue';
const tab = inject('tab', ref('shop'));

const list = ref([]);
const loading = ref(false);
const keyword = ref('');
const showModal = ref(false);
const showConfirm = ref(false);
const editing = ref(false);
const saving = ref(false);
const deleting = ref(false);
const editingId = ref(null);
const confirmItem = ref(null);
const stopsText = ref('');

const formData = ref({
  title: '',
  tag: '',
  status: 'active',
  sort: 999,
  desc: '',
  score: '',
  summary: '',
  label: '',
  coverSummary: '',
  duration: '',
  highlight: '',
  facilityType: '',
  time: '',
  images: [],
  coverImage: '',
  contact: { phone: '', wechat: '', address: '', hours: '' }
});

const typeLabels = {
  shop: '美食探店',
  product: '农产品',
  route: '文旅路线',
  facility: '便民设施',
  mural: '墙绘活动'
};

const typeLabel = computed(() => typeLabels[currentType.value] || '内容');

const filteredList = computed(() => {
  if (!keyword.value) return list.value;
  const kw = keyword.value.toLowerCase();
  return list.value.filter(
    (item) =>
      (item.title || item.name || '').toLowerCase().includes(kw) ||
      (item.tag || item.label || '').toLowerCase().includes(kw)
  );
});

function filterList() {}

function formatTime(ts) {
  if (!ts) return '-';
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// 监听 tab 变化
watch(
  tab,
  (val) => {
    const types = ['shop', 'product', 'route', 'facility', 'mural'];
    if (types.includes(val)) {
      currentType.value = val;
      loadList();
    }
  },
  { immediate: true }
);

async function loadList() {
  if (!currentType.value) return;
  loading.value = true;
  try {
    const res = await callAPI({ action: 'list', type: currentType.value });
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

function resetForm() {
  formData.value = {
    title: '',
    tag: '',
    status: 'active',
    sort: 999,
    desc: '',
    score: '',
    summary: '',
    label: '',
    coverSummary: '',
    duration: '',
    highlight: '',
    facilityType: '',
    time: '',
    remain: '',
    images: [],
    coverImage: '',
    contact: { phone: '', wechat: '', address: '', hours: '' }
  };
  stopsText.value = '';
}

const imagesText = computed({
  get: () => (formData.value.images || []).join('\n'),
  set: (val) => {
    formData.value.images = val
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }
});

function openAdd() {
  editing.value = false;
  editingId.value = null;
  resetForm();
  showModal.value = true;
}

function openEdit(item) {
  editing.value = true;
  editingId.value = item._id;
  formData.value = {
    ...item,
    images: item.images || [],
    contact: item.contact ? { ...item.contact } : { phone: '', wechat: '', address: '', hours: '' }
  };
  if (item.stops && Array.isArray(item.stops)) {
    stopsText.value = item.stops.join('\n');
  }
  showModal.value = true;
}

function closeModal() {
  showModal.value = false;
}

function confirmDelete(item) {
  confirmItem.value = item;
  showConfirm.value = true;
}

async function saveData() {
  if (!formData.value.title?.trim()) {
    emit('toast', { type: 'error', msg: '请输入标题/名称' });
    return;
  }
  saving.value = true;

  const data = { ...formData.value };
  // 处理路线途经点
  if (currentType.value === 'route' && stopsText.value) {
    data.stops = stopsText.value
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  try {
    let res;
    if (editing.value) {
      res = await callAPI({ action: 'update', type: currentType.value, id: editingId.value, data });
    } else {
      res = await callAPI({ action: 'add', type: currentType.value, data });
    }

    if (res.code === 0) {
      emit('toast', { type: 'success', msg: editing.value ? '更新成功，已同步到小程序' : '添加成功，已同步到小程序' });
      showModal.value = false;
      loadList();
    } else {
      emit('toast', { type: 'error', msg: res.msg || '保存失败' });
    }
  } catch (e) {
    emit('toast', { type: 'error', msg: '保存失败: ' + e.message });
  }
  saving.value = false;
}

async function doDelete() {
  deleting.value = true;
  try {
    const res = await callAPI({ action: 'delete', type: currentType.value, id: confirmItem.value._id });
    if (res.code === 0) {
      emit('toast', { type: 'success', msg: '删除成功，已同步到小程序' });
      showConfirm.value = false;
      loadList();
    } else {
      emit('toast', { type: 'error', msg: res.msg || '删除失败' });
    }
  } catch (e) {
    emit('toast', { type: 'error', msg: '删除失败: ' + e.message });
  }
  deleting.value = false;
}
</script>

<style scoped>
.image-preview-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.image-preview-thumb {
  width: 80px;
  height: 80px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid #e5e5e5;
}
</style>
