import { registerSW } from 'virtual:pwa-register';
import { useNav } from './nav';

// 새 버전 받기 (iPhone 웹앱, NFR-06).
// 새 버전이 준비되면 묻지 않고 새로 고친다. 다만 타이머나 스톱워치, 편집 화면에서는
// 하던 일이 끊기지 않게 기다렸다가 목록 화면으로 돌아왔을 때 새로 고친다.
// 저장된 타이머와 이름은 기기 저장소(IndexedDB)에 따로 있어서 새로 고쳐도 그대로 남는다.

export function startAppUpdates(): void {
  let ready = false; // 새 버전이 받아져 기다리는 중
  let applying = false;
  let registration: ServiceWorkerRegistration | undefined;

  /** 지금 새로 고쳐도 하던 일이 끊기지 않는지: 목록 화면이고 글자를 입력하는 중이 아니다 */
  const safeNow = () => {
    const { stack } = useNav.getState();
    const typing = document.activeElement instanceof HTMLInputElement;
    return stack.length === 1 && stack[0].name === 'list' && !typing;
  };

  const tryApply = () => {
    if (!ready || applying || !safeNow()) return;
    applying = true;
    // 기다리던 새 버전에게 넘겨받으라고 알린다. 넘겨받으면 화면이 새로 고쳐진다.
    void applyUpdate(true);
  };

  const applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      ready = true;
      tryApply();
    },
    onRegisteredSW(_url, r) {
      registration = r;
    },
  });

  // 목록으로 돌아왔을 때, 입력을 마쳤을 때 다시 본다.
  useNav.subscribe(tryApply);
  document.addEventListener('focusout', () => setTimeout(tryApply, 0));

  // 앱이 다시 보일 때마다 새 버전이 있는지 확인한다.
  // (홈 화면 웹앱은 닫지 않고 계속 쓰는 일이 많아서 열 때만 확인하면 늦다.)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    void registration?.update().catch(() => {});
    tryApply();
  });
}
