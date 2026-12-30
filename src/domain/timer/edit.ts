import { newInterval } from './defaults';
import {
  INTERVAL_TYPE_NAMES,
  LIMITS,
  type Interval,
  type SoundOptions,
  type Timer,
  type VoiceId,
} from './types';

// 타이머 편집의 커맨드 (CLAUDE.md 7.3). 모두 새 타이머를 돌려주는 순수 함수다.
// 값 검사는 validate.ts가 저장할 때 한다. 여기서는 구조 규칙만 지킨다.

export const DEFAULT_PREPARE_SEC = 10;
export const DEFAULT_COOLDOWN_SEC = 30;

/** RenameTimer */
export function renameTimer(timer: Timer, name: string): Timer {
  return { ...timer, name };
}

/** SetPrepare */
export function setPrepare(timer: Timer, change: { enabled?: boolean; sec?: number }): Timer {
  return {
    ...timer,
    prepare_enabled: change.enabled ?? timer.prepare_enabled,
    prepare_sec: change.sec ?? timer.prepare_sec,
  };
}

/** SetWorkRest: 타바타와 라운드의 운동 시간과 휴식 시간 */
export function setWorkRest(
  timer: Timer,
  change: { work_sec?: number; rest_sec?: number },
): Timer {
  if (timer.type === 'CUSTOM') return timer;
  const [work, rest] = timer.intervals;
  return {
    ...timer,
    intervals: [
      { ...work, duration_sec: change.work_sec ?? work.duration_sec },
      { ...rest, duration_sec: change.rest_sec ?? rest.duration_sec },
    ],
  };
}

/** AddInterval: 목록 끝에 새 구간을 넣는다. 마지막 구간이 운동이면 휴식, 휴식이면 운동 */
export function addInterval(timer: Timer): Timer {
  if (timer.type !== 'CUSTOM') return timer;
  const last = timer.intervals[timer.intervals.length - 1];
  const added = last?.type === 'WORK' ? newInterval('REST', 30) : newInterval('WORK', 60);
  return { ...timer, intervals: [...timer.intervals, added] };
}

/** UpdateInterval: 구간의 이름, 종류, 시간을 바꾼다 */
export function updateInterval(
  timer: Timer,
  id: string,
  change: Partial<Omit<Interval, 'id'>>,
): Timer {
  if (timer.type !== 'CUSTOM') return timer;
  return {
    ...timer,
    intervals: timer.intervals.map((iv) => {
      if (iv.id !== id) return iv;
      const next = { ...iv, ...change };
      // 이름을 따로 짓지 않았으면 종류를 바꿀 때 기본 이름도 따라 바꾼다.
      if (
        change.type &&
        change.type !== iv.type &&
        change.name === undefined &&
        iv.name === INTERVAL_TYPE_NAMES[iv.type]
      ) {
        next.name = INTERVAL_TYPE_NAMES[change.type];
      }
      return next;
    }),
  };
}

/** ReorderIntervals: from 자리의 구간을 to 자리로 옮긴다 */
export function reorderIntervals(timer: Timer, from: number, to: number): Timer {
  const n = timer.intervals.length;
  const ok = (i: number) => Number.isInteger(i) && i >= 0 && i < n;
  if (timer.type !== 'CUSTOM' || !ok(from) || !ok(to) || from === to) return timer;
  const intervals = [...timer.intervals];
  const [moved] = intervals.splice(from, 1);
  intervals.splice(to, 0, moved);
  return { ...timer, intervals };
}

/** RemoveInterval: 마지막 1개는 지울 수 없다 */
export function removeInterval(timer: Timer, id: string): Timer {
  if (timer.type !== 'CUSTOM' || timer.intervals.length <= 1) return timer;
  return { ...timer, intervals: timer.intervals.filter((iv) => iv.id !== id) };
}

/** SetRepeat: 라운드, 세트, 사이클 수 */
export function setRepeat(
  timer: Timer,
  change: { round_count?: number; set_count?: number; cycle_count?: number },
): Timer {
  return {
    ...timer,
    round_count: change.round_count ?? timer.round_count,
    set_count: change.set_count ?? timer.set_count,
    cycle_count: change.cycle_count ?? timer.cycle_count,
  };
}

/** 쿨다운을 넣을 자리가 있는지. 세트 수나 사이클 수가 2 이상일 때만 화면에 보인다 */
export function cooldownApplies(timer: Pick<Timer, 'set_count' | 'cycle_count'>): boolean {
  return timer.set_count >= 2 || timer.cycle_count >= 2;
}

/** SetCooldown */
export function setCooldown(timer: Timer, change: { enabled?: boolean; sec?: number }): Timer {
  return {
    ...timer,
    cooldown_enabled: change.enabled ?? timer.cooldown_enabled,
    cooldown_sec: change.sec ?? timer.cooldown_sec,
  };
}

/** SoundOptionChanged: 사운드 편집에서 확인한 내용을 편집 중인 타이머에 담는다 */
export function setSoundOptions(
  timer: Timer,
  sound_options: SoundOptions,
  voice: VoiceId = timer.voice,
  ticktock: boolean = timer.ticktock,
): Timer {
  return { ...timer, sound_options: { ...sound_options }, voice, ticktock };
}

/**
 * 저장하기 전에 화면에 보이지 않는 값을 정리한다.
 * 꺼져 있거나 가려진 준비와 쿨다운의 시간이 범위를 벗어났으면 기본값으로 되돌린다.
 * (보이지 않는 입력 때문에 저장이 막히면 사용자가 고칠 수 없다.)
 */
export function normalizeDraft(timer: Timer): Timer {
  const bad = (v: number) =>
    !Number.isInteger(v) || v < LIMITS.DURATION_MIN_SEC || v > LIMITS.DURATION_MAX_SEC;
  let next = timer;
  if (!timer.prepare_enabled && bad(timer.prepare_sec)) {
    next = { ...next, prepare_sec: DEFAULT_PREPARE_SEC };
  }
  if ((!timer.cooldown_enabled || !cooldownApplies(timer)) && bad(timer.cooldown_sec)) {
    next = { ...next, cooldown_sec: DEFAULT_COOLDOWN_SEC };
  }
  return next;
}
