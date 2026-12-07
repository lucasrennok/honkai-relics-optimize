import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// base './' para funcionar em qualquer caminho do GitHub Pages (usuario.github.io/repo/)
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: { '@shared': path.resolve(__dirname, '../shared') },
  },
  server: { fs: { allow: ['..'] } },
});
