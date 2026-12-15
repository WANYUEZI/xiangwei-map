<template>
  <!-- Login -->
  <div v-if="!loggedIn" class="login-overlay">
    <div class="login-card">
      <div class="logo">🗺️</div>
      <h1>乡味地图</h1>
      <p class="subtitle">Vue 管理后台</p>

      <!-- 连接诊断 -->
      <div v-if="diag" class="diag">
        <div>
          代理连接:
          <span :class="diag.callFunctionOk ? 'ok' : 'fail'">{{ diag.callFunctionOk ? '✓ 已连通' : '✗ 未连通' }}</span>
        </div>
        <div v-if="diag.errors.length" style="margin-top: 8px; color: #d94a4a; font-size: 12px; line-height: 1.5">
          {{ diag.errors[diag.errors.length - 1] }}
        </div>
      </div>

      <div class="form-group">
        <label>管理员密码</label>
        <input
          type="password"
          v-model="password"
          placeholder="请输入管理员密码"
          @keyup.enter="doLogin"
          :disabled="connecting"
        />
      </div>
      <button class="btn-login" @click="doLogin" :disabled="connecting">
        <span v-if="connecting" class="loading-spinner"></span>
        <span v-else>{{ connecting ? '连接中...' : '连接并登录' }}</span>
      </button>
      <div class="error" v-if="loginError">{{ loginError }}</div>
    </div>
  </div>

  <!-- Main App -->
  <div v-else class="app">
    <aside class="sidebar">
      <div class="sidebar-header">
        <div class="logo-text">🗺️ 乡味地图</div>
        <div class="logo-sub">Vue 管理后台</div>
      </div>
      <nav class="sidebar-nav">
        <div class="nav-section">数据概览</div>
        <div class="nav-item" :class="{ active: tab === 'dashboard' }" @click="tab = 'dashboard'">
          <span class="icon">📊</span> <span>数据概览</span>
        </div>
        <div class="nav-section">内容管理</div>
        <div class="nav-item" :class="{ active: tab === 'shop' }" @click="switchTab('shop')">
          <span class="icon">🍜</span> <span>美食探店</span>
        </div>
        <div class="nav-item" :class="{ active: tab === 'product' }" @click="switchTab('product')">
          <span class="icon">🌾</span> <span>农产品</span>
        </div>
        <div class="nav-item" :class="{ active: tab === 'route' }" @click="switchTab('route')">
          <span class="icon">🗺️</span> <span>文旅路线</span>
        </div>
        <div class="nav-item" :class="{ active: tab === 'facility' }" @click="switchTab('facility')">
          <span class="icon">🏪</span> <span>便民设施</span>
        </div>
        <div class="nav-item" :class="{ active: tab === 'mural' }" @click="switchTab('mural')">
          <span class="icon">🎨</span> <span>墙绘活动</span>
        </div>
        <div class="nav-section">用户数据</div>
        <div class="nav-item" :class="{ active: tab === 'bookings' }" @click="switchTab('bookings')">
          <span class="icon">📋</span> <span>预约管理</span>
        </div>
        <div class="nav-item" :class="{ active: tab === 'reviews' }" @click="switchTab('reviews')">
          <span class="icon">⭐</span> <span>评价管理</span>
        </div>
        <div class="nav-item" :class="{ active: tab === 'feedback' }" @click="switchTab('feedback')">
          <span class="icon">💬</span> <span>反馈管理</span>
        </div>
        <div class="nav-item" :class="{ active: tab === 'buyList' }" @click="switchTab('buyList')">
          <span class="icon">🛒</span> <span>想买清单</span>
        </div>
      </nav>
      <div class="sidebar-footer">
        <div style="margin-bottom: 8px; font-size: 11px; color: rgba(255, 255, 255, 0.4)">
          连接: <span style="color: #4ade80">Vite 代理</span>
        </div>
        <button class="btn-logout" @click="doLogout">退出登录</button>
      </div>
    </aside>

    <main class="main">
      <div class="topbar">
        <h2>{{ pageTitle }}</h2>
        <span class="env-badge">环境: {{ envId }}</span>
      </div>
      <div class="content-area">
        <component :is="currentComponent" :key="tab" @toast="showToast" />
      </div>
    </main>
  </div>

  <!-- Toast -->
  <div v-if="toast" class="toast" :class="'toast-' + toast.type">
    {{ toast.msg }}
  </div>
</template>

<script setup>
import { ref, computed, onMounted, provide } from 'vue';
import { initCloudBase, getLoginMode, getEnvId } from './api/cloudbase.js';
import Dashboard from './views/Dashboard.vue';
import ContentManager from './views/ContentManager.vue';
import UserData from './views/UserData.vue';

const password = ref('');
const loggedIn = ref(false);
const connecting = ref(false);
const loginError = ref('');
const diag = ref(null);
const tab = ref('dashboard');
const toast = ref(null);
const loginMode = ref(null);
const envId = ref(getEnvId());

// provide tab 给子组件
provide('tab', tab);

const contentTabs = ['shop', 'product', 'route', 'facility', 'mural'];
const userTabs = ['bookings', 'reviews', 'feedback', 'buyList'];

const pageTitle = computed(() => {
  const titles = {
    dashboard: '📊 数据概览',
    shop: '🍜 美食探店管理',
    product: '🌾 农产品管理',
    route: '🗺️ 文旅路线管理',
    facility: '🏪 便民设施管理',
    activity: '🎨 墙绘活动管理',
    bookings: '📋 预约管理',
    reviews: '⭐ 评价管理',
    feedback: '💬 反馈管理',
    buyList: '🛒 想买清单'
  };
  return titles[tab.value] || '';
});

const currentComponent = computed(() => {
  if (tab.value === 'dashboard') return Dashboard;
  if (contentTabs.includes(tab.value)) return ContentManager;
  if (userTabs.includes(tab.value)) return UserData;
  return Dashboard;
});

async function doLogin() {
  if (!password.value.trim()) {
    loginError.value = '请输入管理员密码';
    return;
  }
  connecting.value = true;
  loginError.value = '';
  diag.value = null;

  const result = await initCloudBase();
  diag.value = result.diag;
  loginMode.value = result.loginMode;

  if (!result.success) {
    connecting.value = false;
    loginError.value = '云服务连接失败，请查看诊断信息';
    return;
  }

  // 验证管理员密码
  try {
    const { callAPI } = await import('./api/cloudbase.js');
    const res = await callAPI({ action: 'stats' });
    if (res.code === 0) {
      loggedIn.value = true;
    } else {
      loginError.value = res.msg || '密码错误';
    }
  } catch (e) {
    loginError.value = '验证失败: ' + e.message;
  }
  connecting.value = false;
}

function switchTab(t) {
  tab.value = t;
}

function doLogout() {
  loggedIn.value = false;
  password.value = '';
  diag.value = null;
  tab.value = 'dashboard';
}

function showToast({ type, msg }) {
  toast.value = { type, msg };
  setTimeout(() => {
    toast.value = null;
  }, 2500);
}
</script>
