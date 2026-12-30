import { draftTimer, newInterval } from './defaults';
import { tick, type TimerEvent, type TimerRun } from './run';
import type { IntervalType, Timer } from './types';

// 테스트에서 쓰는 도우미. 앱 코드에서는 쓰지 않는다.

export function makeTimer(change: Partial<Timer> = {}, type: Timer['type'] = 'CUSTOM'): Timer {
  return { ...draftTimer(type, new Date('2026-12-30T00:00:00Z')), ...change };
}

export function iv(name: string, type: IntervalType, duration_sec: number) {
  return { ...newInterval(type, duration_sec), name };
}

/** 대표 사례: 바이크 1분, 휴식 30초, 샌드백 30초 */
export function bikeAndBag(change: Partial<Timer> = {}): Timer {
  return makeTimer({
    name: '바이크와 샌드백',
    intervals: [iv('바이크', 'WORK', 60), iv('휴식', 'REST', 30), iv('샌드백', 'WORK', 30)],
    ...change,
  });
}

/** from부터 to까지 step_ms 간격으로 tick을 부르고, 나온 이벤트를 모은다 */
export function drive(
  run: TimerRun,
  from: number,
  to: number,
  step_ms = 100,
): { run: TimerRun; events: TimerEvent[] } {
  const events: TimerEvent[] = [];
  for (let now = from; now <= to; now += step_ms) {
    const r = tick(run, now);
    run = r.run;
    events.push(...r.events);
  }
  return { run, events };
}
