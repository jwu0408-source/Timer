import type { CueType, IntervalType, Timer } from './types';

// 진행 순서 (CLAUDE.md 5.1).
// 99라운드 × 99세트 × 99사이클처럼 큰 설정도 있어서 단계 목록을 미리 다 만들지 않고,
// 번호나 경과 시간으로 그때그때 계산한다.

export type StepKind = 'PREPARE' | 'INTERVAL' | 'COOLDOWN';

export type Step = {
  index: number;
  kind: StepKind;
  /** 화면에 보이는 이름: 준비, 구간 이름, 쿨다운 */
  name: string;
  /** 구간일 때만 운동 또는 휴식 */
  interval_type: IntervalType | null;
  duration_sec: number;
  /** 운동 전체에서 이 단계가 시작하고 끝나는 지점(ms) */
  start_ms: number;
  end_ms: number;
  /** 진행 위치 (1부터). 준비는 첫 라운드, 쿨다운은 방금 끝난 세트의 위치를 가진다 */
  cycle: number;
  set: number;
  round: number;
  /** 라운드 안에서 몇 번째 구간인지 (1부터). 구간이 아니면 0 */
  interval_no: number;
  /** 이 단계가 끝날 때 울리는 알림 (5.3의 표) */
  end_cues: CueType[];
};

export type Sequence = {
  step_count: number;
  total_ms: number;
  round_count: number;
  set_count: number;
  cycle_count: number;
  /** 번호로 단계를 구한다 */
  stepAt(index: number): Step;
  /** 경과 시간이 속한 단계의 번호. 단계의 끝 지점은 다음 단계에 속한다. 전체 시간 이상이면 마지막 단계 */
  indexAt(elapsed_ms: number): number;
};

export const PREPARE_NAME = '준비';
export const COOLDOWN_NAME = '쿨다운';

/** 쿨다운이 실제로 들어가는지: 켜져 있고 세트가 전체에 2개 이상일 때 */
function hasCooldown(timer: Timer): boolean {
  return timer.cooldown_enabled && timer.set_count * timer.cycle_count > 1;
}

/** 전체 시간(초). 저장하지 않고 매번 계산한다 */
export function totalDurationSec(timer: Timer): number {
  const sets = timer.set_count * timer.cycle_count;
  const roundSec = timer.intervals.reduce((s, iv) => s + iv.duration_sec, 0);
  return (
    (timer.prepare_enabled ? timer.prepare_sec : 0) +
    roundSec * timer.round_count * sets +
    (hasCooldown(timer) ? timer.cooldown_sec * (sets - 1) : 0)
  );
}

export function buildSequence(timer: Timer): Sequence {
  const intervals = timer.intervals.map((iv) => ({ ...iv }));
  const n = intervals.length;
  if (n === 0) throw new Error('구간이 하나는 있어야 합니다');

  const prep = timer.prepare_enabled ? 1 : 0;
  const prepMs = prep * timer.prepare_sec * 1000;
  const R = timer.round_count;
  const S = timer.set_count;
  const C = timer.cycle_count;
  const sets = S * C;
  const cd = hasCooldown(timer);
  const cdMs = cd ? timer.cooldown_sec * 1000 : 0;

  // 라운드 안에서 각 구간이 시작하는 지점
  const offsets: number[] = [];
  let roundMs = 0;
  for (const iv of intervals) {
    offsets.push(roundMs);
    roundMs += iv.duration_sec * 1000;
  }
  const roundsMs = R * roundMs; // 한 세트의 라운드 전체
  const setMs = roundsMs + cdMs; // 쿨다운을 포함한 한 세트
  const setSteps = R * n + (cd ? 1 : 0);
  const step_count = prep + sets * R * n + (cd ? sets - 1 : 0);
  const total_ms = totalDurationSec(timer) * 1000;

  function stepAt(index: number): Step {
    if (!Number.isInteger(index) || index < 0 || index >= step_count) {
      throw new RangeError(`단계 번호가 범위를 벗어났습니다: ${index}`);
    }
    if (prep === 1 && index === 0) {
      return {
        index,
        kind: 'PREPARE',
        name: PREPARE_NAME,
        interval_type: null,
        duration_sec: timer.prepare_sec,
        start_ms: 0,
        end_ms: prepMs,
        cycle: 1,
        set: 1,
        round: 1,
        interval_no: 0,
        end_cues: ['PREPARE'],
      };
    }
    const j = index - prep;
    const setIdx = Math.floor(j / setSteps);
    const k = j % setSteps;
    const cycle = Math.floor(setIdx / S) + 1;
    const set = (setIdx % S) + 1;
    const setStart = prepMs + setIdx * setMs;

    if (k === R * n) {
      // 쿨다운. 끝나면 다음 세트의 첫 구간 종류에 맞는 알림이 울린다.
      const start_ms = setStart + roundsMs;
      return {
        index,
        kind: 'COOLDOWN',
        name: COOLDOWN_NAME,
        interval_type: null,
        duration_sec: timer.cooldown_sec,
        start_ms,
        end_ms: start_ms + cdMs,
        cycle,
        set,
        round: R,
        interval_no: 0,
        end_cues: [intervals[0].type],
      };
    }

    const roundIdx = Math.floor(k / n);
    const ivIdx = k % n;
    const iv = intervals[ivIdx];
    const start_ms = setStart + roundIdx * roundMs + offsets[ivIdx];
    let end_cues: CueType[];
    if (ivIdx < n - 1) end_cues = [intervals[ivIdx + 1].type];
    // 같은 세트의 다음 라운드로: 라운드 알림 뒤에 시작할 구간의 알림이 이어진다 (5.4)
    else if (roundIdx < R - 1) end_cues = ['ROUND', intervals[0].type];
    else if (setIdx < sets - 1) end_cues = set === S ? ['SET_END', 'CYCLE'] : ['SET_END'];
    else end_cues = ['FINISH'];
    return {
      index,
      kind: 'INTERVAL',
      name: iv.name,
      interval_type: iv.type,
      duration_sec: iv.duration_sec,
      start_ms,
      end_ms: start_ms + iv.duration_sec * 1000,
      cycle,
      set,
      round: roundIdx + 1,
      interval_no: ivIdx + 1,
      end_cues,
    };
  }

  function indexAt(elapsed_ms: number): number {
    if (elapsed_ms >= total_ms) return step_count - 1;
    if (elapsed_ms < prepMs) return 0;
    const t = Math.max(0, elapsed_ms) - prepMs;
    const setIdx = Math.min(Math.floor(t / setMs), sets - 1);
    const inSet = t - setIdx * setMs;
    const base = prep + setIdx * setSteps;
    if (inSet >= roundsMs) return base + R * n; // 쿨다운
    const roundIdx = Math.floor(inSet / roundMs);
    const inRound = inSet - roundIdx * roundMs;
    let ivIdx = n - 1;
    while (ivIdx > 0 && offsets[ivIdx] > inRound) ivIdx--;
    return base + roundIdx * n + ivIdx;
  }

  return { step_count, total_ms, round_count: R, set_count: S, cycle_count: C, stepAt, indexAt };
}

/** 모든 단계를 순서대로 낸다. 테스트와 작은 타이머용 */
export function* listSteps(seq: Sequence): Generator<Step> {
  for (let i = 0; i < seq.step_count; i++) yield seq.stepAt(i);
}
