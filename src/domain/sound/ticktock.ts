import type { Step } from '../timer/sequence';

// 째깍 소리: 준비, 운동, 휴식, 쿨다운이 진행되는 동안 박자를 낸다.
// 여기서는 언제 어떤 소리를 얼마나 크게, 얼마나 높게 낼지만 정한다. 순수 함수라서 화면과 소리에 의존하지 않는다.
//
// 간격, 크기, 음높이는 모두 아래 TICKTOCK 한곳에 모았다. 바꾸고 싶으면 여기 숫자만 고치면 된다.
//   - 크기(level)는 소리의 최대값이다. 음성과 효과음이 0.9다.
//   - 음높이(hz)는 숫자가 클수록 높은 소리다.

export const TICKTOCK = {
  /** 각 단계의 마지막 이만큼은 내지 않는다 (ms). "삼, 이, 일"을 세는 동안이다 */
  quiet_ms: 3000,

  /** 음성이 나오는 동안 째깍 소리에 곱하는 크기. 0.35면 약 3분의 1로 줄인다 */
  duck: 0.35,

  /** 준비, 휴식, 쿨다운: 차분한 틱톡 */
  calm: {
    /** 틱과 톡 사이의 간격 (ms). 500이면 1초에 틱톡 한 번 */
    interval_ms: 500,
    /** 초 숫자가 바뀌는 순간의 "틱" */
    tick: { hz: 2100, level: 0.22 },
    /** 그 뒤의 "톡". 틱보다 낮고 작다 */
    tock: { hz: 1400, level: 0.16 },
  },

  /** 운동 구간: 급박한 째깍 소리 */
  work: {
    /** 소리 사이의 간격 (ms). 250이면 1초에 네 번 */
    interval_ms: 250,
    /** 짧고 날카로운 소리의 음높이 */
    hz: 3400,
    /** 보통 박자의 크기 */
    level: 0.2,
    /** 초 숫자가 바뀌는 순간의 박자는 조금 더 강하게 */
    accent_level: 0.32,
    /** 구간의 마지막 이만큼부터 점점 급해진다 (ms). 간격은 그대로 두고 음높이와 크기를 올린다 */
    ramp_ms: 10000,
    /** 다 올라갔을 때 음높이가 몇 배인지 (1.5면 다섯 음쯤 높다) */
    ramp_pitch: 1.5,
    /** 다 올라갔을 때 크기가 몇 배인지 */
    ramp_level: 1.8,
  },
} as const;

export type TickTockClip = 'clock_tick' | 'clock_tock' | 'clock_sharp';

export type TickTockBeat = {
  /** 단계 안에서 몇 번째 박자인지 (0부터) */
  n: number;
  /** 단계가 시작되고 몇 ms째에 울리는 박자인지 */
  at_ms: number;
  clip: TickTockClip;
  /** 크기 (최대값) */
  level: number;
  /** 음높이 배율. 1이면 원래 높이 */
  pitch: number;
  /** 초 숫자가 바뀌는 순간의 박자 */
  on_second: boolean;
};

type BeatStep = Pick<Step, 'kind' | 'interval_type' | 'duration_sec'>;

const isWork = (step: BeatStep) => step.kind === 'INTERVAL' && step.interval_type === 'WORK';

/** 그 단계의 박자 간격 (ms) */
export function tickTockInterval(step: BeatStep): number {
  return isWork(step) ? TICKTOCK.work.interval_ms : TICKTOCK.calm.interval_ms;
}

/**
 * 단계가 시작되고 step_elapsed_ms가 지났을 때, 가장 최근 박자.
 * 마지막 3초에 들어섰으면 null (소리를 내지 않는다).
 */
export function tickTockBeat(step: BeatStep, step_elapsed_ms: number): TickTockBeat | null {
  if (step_elapsed_ms < 0) return null;
  const interval = tickTockInterval(step);
  const n = Math.floor(step_elapsed_ms / interval);
  const at_ms = n * interval;
  // 박자가 울리는 순간에 남은 시간이 3초보다 길어야 한다.
  const remaining = step.duration_sec * 1000 - at_ms;
  if (remaining <= TICKTOCK.quiet_ms) return null;
  const on_second = at_ms % 1000 === 0;

  if (!isWork(step)) {
    // 틱과 톡을 번갈아 낸다.
    const tick = n % 2 === 0;
    const sound = tick ? TICKTOCK.calm.tick : TICKTOCK.calm.tock;
    return { n, at_ms, clip: tick ? 'clock_tick' : 'clock_tock', level: sound.level, pitch: 1, on_second };
  }

  const w = TICKTOCK.work;
  // 마지막 10초에 들어서면 0에서 1까지 조금씩 올라간다 (남은 3초에서 1).
  const urgency = Math.min(1, Math.max(0, (w.ramp_ms - remaining) / (w.ramp_ms - TICKTOCK.quiet_ms)));
  return {
    n,
    at_ms,
    clip: 'clock_sharp',
    level: (on_second ? w.accent_level : w.level) * (1 + urgency * (w.ramp_level - 1)),
    pitch: 1 + urgency * (w.ramp_pitch - 1),
    on_second,
  };
}
