import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// 호스팅은 Cloudflare Pages라서 base는 '/'다.
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    VitePWA({
      // 새 버전은 받아 두고 기다리게 한다. 언제 넘어갈지는 src/app/appUpdate.ts가 정한다.
      registerType: 'prompt',
      includeAssets: ['icon-180.png'],
      // 글꼴과 음성 파일까지 미리 받아 두어 비행기 모드에서도 그대로 보이고 들리게 한다 (NFR-04).
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2,m4a,mp3,wav}'] },
      manifest: {
        name: '운동 타이머',
        short_name: '운동 타이머',
        lang: 'ko',
        display: 'standalone',
        orientation: 'any', // 가로로 돌리면 두 칸 배치가 된다 (landscape.css)
        background_color: '#0D0E10',
        theme_color: '#0D0E10',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { environment: 'jsdom' },
});
