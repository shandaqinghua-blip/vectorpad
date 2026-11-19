import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 相对资源地址让同一构建能部署在域名根目录或 GitHub Pages 的仓库子目录。
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'drawing-engine', test: /[/\\]node_modules[/\\](konva|react-konva)[/\\]/ }] } },
    },
  },
});
