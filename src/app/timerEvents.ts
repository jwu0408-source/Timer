import type { TickTockBeat } from '../domain/sound/ticktock';
import type { TimerEvent } from '../domain/timer/run';
import type { Timer } from '../domain/timer/types';

// TimerRun이 내는 이벤트를 전하는 통로 (CLAUDE.md 4장).
// 타이머 화면은 소리를 직접 고르지 않는다. 사운드 쪽(M3)이 여기를 듣고 울린다.

/**
 * 화면이 알려 주는 일도 함께 전한다. 도메인 이벤트가 따로 없는 것들이다.
 * IntervalSkipped: 건너뛰기를 눌렀다. TimerAbandoned: X로 나갔다(AbandonTimer).
 * TickTock: 진행 중 째깍 소리를 낼 때가 됐다 (domain/sound/ticktock.ts).
 */
export type AppTimerEvent =
  | TimerEvent
  | { type: 'IntervalSkipped' }
  | { type: 'TimerAbandoned' }
  | { type: 'TickTock'; beat: TickTockBeat; delay_ms: number };

type Listener = (timer: Timer, event: AppTimerEvent) => void;
const listeners = new Set<Listener>();

export function onTimerEvent(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitTimerEvent(timer: Timer, event: AppTimerEvent): void {
  for (const l of listeners) l(timer, event);
}
