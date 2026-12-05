import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run build`      — oddiy sayt (server dist/ papkani o'zi beradi)
// `npm run build:apk`  — APK uchun: nisbiy yo'llar (base './'), HashRouter, VITE_API_URL .env.apk dan olinadi
export default defineConfig(({ mode }) => ({
  base: mode === 'apk' ? './' : '/',
  plugins: [react()],
  build: { outDir: mode === 'apk' ? 'dist-apk' : 'dist', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000',
      '/socket.io': { target: 'http://localhost:4000', ws: true },
    },
  },
}));
