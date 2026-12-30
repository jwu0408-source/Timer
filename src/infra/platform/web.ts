import type { Platform } from './types';

// 웹(iPhone 홈 화면 웹앱, PC 브라우저) 구현.

export function createWebPlatform(): Platform {
  let wantAwake = false;
  let sentinel: WakeLockSentinel | null = null;

  const acquire = async () => {
    if (!wantAwake || sentinel || !('wakeLock' in navigator)) return;
    if (document.visibilityState !== 'visible') return;
    try {
      const s = await navigator.wakeLock.request('screen');
      if (!wantAwake) {
        void s.release().catch(() => {});
        return;
      }
      sentinel = s;
      s.addEventListener('release', () => {
        if (sentinel === s) sentinel = null;
      });
    } catch {
      // 저전력 모드 등에서 거절될 수 있다. 앱은 그대로 동작한다.
    }
  };

  // 화면으로 돌아올 때마다 다시 요청해야 한다 (3장 플랫폼 제약).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void acquire();
  });

  return {
    backgroundMode: 'ASK_ON_RETURN',

    setKeepAwake(on) {
      wantAwake = on;
      if (on) void acquire();
      else if (sentinel) {
        const s = sentinel;
        sentinel = null;
        void s.release().catch(() => {});
      }
    },

    onVisibilityChange(listener) {
      const handler = () => listener(document.visibilityState !== 'visible');
      document.addEventListener('visibilitychange', handler);
      return () => document.removeEventListener('visibilitychange', handler);
    },

    vibrate(pattern) {
      // iPhone은 Vibration API가 없다.
      if ('vibrate' in navigator) navigator.vibrate(pattern);
    },

    onBackKey(listener) {
      const handler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') listener();
      };
      window.addEventListener('keydown', handler);
      return () => window.removeEventListener('keydown', handler);
    },

    onIncomingCall() {
      // 웹에서는 전화를 알 수 없다. 돌아왔을 때 이어 하기 팝업으로 대신한다.
      return () => {};
    },

    async requestNotificationPermission() {
      // 웹앱은 다른 앱을 쓰는 동안 알림을 보내지 않으므로 묻지 않는다.
      return true;
    },

    async requestPersistentStorage() {
      if (!navigator.storage?.persisted) return false;
      if (await navigator.storage.persisted()) return true;
      return navigator.storage.persist ? navigator.storage.persist() : false;
    },

    exitApp() {
      // 웹앱은 스스로 닫을 수 없다.
    },
  };
}
