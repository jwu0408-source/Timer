import type { TimerEvent } from '../domain/timer/run';
import type { Timer } from '../domain/timer/types';

// TimerRun이 내는 이벤트를 전하는 통로 (CLAUDE.md 4장).
// 타이머 화면은 소리를 직접 고르지 않는다. 사운드 쪽(M3)이 여기를 듣고 울린다.

type Listener = (timer: Timer, event: TimerEvent) => void;
const listeners = new Set<Listener>();

export function onTimerEvent(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitTimerEvent(timer: Timer, event: TimerEvent): void {
  for (const l of listeners) l(timer, event);
}
