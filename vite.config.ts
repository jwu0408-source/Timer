import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// 호스팅은 Cloudflare Pages라서 base는 '/'다.
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-180.png'],
      manifest: {
        name: '운동 타이머',
        short_name: '운동 타이머',
        lang: 'ko',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0D0E10',
        theme_color: '#0D0E10',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  // M1에서 테스트가 생기기 전까지는 테스트 파일이 없어도 통과시킨다.
  test: { environment: 'jsdom', passWithNoTests: true },
});
