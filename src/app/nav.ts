import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { platform } from './services';

// 화면 이동 (CLAUDE.md 7장의 화면 전환 표).
// 바텀시트와 팝업은 각 화면이 스스로 열고 닫는다.

export type Route =
  | { name: 'list' }
  | { name: 'edit' }
  | { name: 'sound' }
  | { name: 'timer'; timerId: string }
  | { name: 'stopwatch' };

type NavState = {
  stack: Route[];
  push(route: Route): void;
  pop(): void;
  /** 목록으로 돌아간다 */
  home(): void;
};

export const useNav = create<NavState>((set) => ({
  stack: [{ name: 'list' }],
  push: (route) => set((s) => ({ stack: [...s.stack, route] })),
  pop: () => set((s) => (s.stack.length > 1 ? { stack: s.stack.slice(0, -1) } : s)),
  home: () => set({ stack: [{ name: 'list' }] }),
}));

// ── 뒤로 가기 키 ─────────────────────────────────────────────
// 화면이나 시트가 뒤로 가기를 가로챌 수 있다. 가장 나중에 등록한 것이 먼저 받는다.
// 처리했으면 true를 돌려준다.

type BackHandler = () => boolean;
const backHandlers: BackHandler[] = [];

export function handleBack(): void {
  for (let i = backHandlers.length - 1; i >= 0; i--) {
    if (backHandlers[i]()) return;
  }
  const { stack, pop } = useNav.getState();
  if (stack.length > 1) pop();
  else platform.exitApp();
}

/** 이 화면(또는 시트)이 떠 있는 동안 뒤로 가기를 먼저 받는다 */
export function useBackHandler(handler: BackHandler, active = true): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const h: BackHandler = () => ref.current();
    backHandlers.push(h);
    return () => {
      const i = backHandlers.indexOf(h);
      if (i >= 0) backHandlers.splice(i, 1);
    };
  }, [active]);
}
