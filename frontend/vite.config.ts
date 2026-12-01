import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// 控制台是唯一的 Vite 入口；落地页由 scripts/gen-landing.mjs 生成到 public/。outDir 由启动脚本指向临时目录
export default defineConfig({
  build: {
    outDir: process.env.TU_OUT_DIR ?? 'dist',
    emptyOutDir: true,
    rollupOptions: { input: { app: resolve(__dirname, 'app.html') } },
  },
  server: { proxy: { '/api': 'http://127.0.0.1:19897', '/mcp': 'http://127.0.0.1:19897', '/i': 'http://127.0.0.1:19897' } },
});
