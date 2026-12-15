import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { wxProxyPlugin } from './wx-proxy.js';

export default defineConfig(({ mode }) => {
  // 加载 .env.local 中的所有变量（不限 VITE_ 前缀）
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [vue(), wxProxyPlugin(env)],
    server: {
      port: 5173,
      host: true,
      open: true
    }
  };
});
