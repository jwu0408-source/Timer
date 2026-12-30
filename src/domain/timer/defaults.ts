import { newId } from '../id';
import {
  INTERVAL_TYPE_NAMES,
  TIMER_TYPE_NAMES,
  type Interval,
  type IntervalType,
  type Timer,
  type TimerType,
} from './types';

/** 새 구간. 기본 이름은 "운동" 또는 "휴식" */
export function newInterval(type: IntervalType, duration_sec: number): Interval {
  return { id: newId(), name: INTERVAL_TYPE_NAMES[type], type, duration_sec };
}

/**
 * DraftTimer: 종류를 고르면 기본값을 채운 저장 전 타이머를 만든다.
 * 타바타는 운동 20초와 휴식 10초 8라운드, 라운드와 커스텀은 운동 1분과 휴식 30초 1라운드.
 */
export function draftTimer(type: TimerType, now: Date = new Date()): Timer {
  const tabata = type === 'TABATA';
  const at = now.toISOString();
  return {
    id: newId(),
    name: TIMER_TYPE_NAMES[type],
    type,
    prepare_enabled: true,
    prepare_sec: 10,
    round_count: tabata ? 8 : 1,
    set_count: 1,
    cycle_count: 1,
    cooldown_enabled: false,
    cooldown_sec: 30,
    intervals: [newInterval('WORK', tabata ? 20 : 60), newInterval('REST', tabata ? 10 : 30)],
    sound_options: {},
    voice: 'female',
    ticktock: true,
    last_used_at: null,
    created_at: at,
    updated_at: at,
  };
}

/** 목록 정렬: 최근에 쓴 순서. 한 번도 안 쓴 타이머는 만든 시각을 쓴다 */
export function sortTimersForList(timers: readonly Timer[]): Timer[] {
  const key = (t: Timer) => t.last_used_at ?? t.created_at;
  return [...timers].sort((a, b) => (key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0));
}
