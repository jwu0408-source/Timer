// 째깍 소리: 준비, 운동, 휴식, 쿨다운이 진행되는 동안 "틱"과 "톡"을 번갈아 낸다.
// 화면의 초 숫자가 바뀌는 순간에 "틱", 그 뒤 한 간격이 지나면 "톡"이다.
// 여기서는 언제 무슨 소리인지만 정한다. 순수 함수라서 화면과 소리에 의존하지 않는다.

/** 틱과 톡 사이의 간격 (ms). 이 값 하나만 바꾸면 빠르기가 바뀐다. 500이면 1초에 틱톡 한 번 */
export const TICKTOCK_INTERVAL_MS = 500;

/** 각 단계의 마지막 이만큼은 내지 않는다 (ms). "삼, 이, 일"을 세는 동안이다 */
export const TICKTOCK_QUIET_MS = 3000;

export type TickTockKind = 'tick' | 'tock';

export type TickTockBeat = {
  /** 단계 안에서 몇 번째 박자인지 (0부터) */
  n: number;
  kind: TickTockKind;
  /** 이 박자의 제때에서 얼마나 늦었는지 (ms) */
  late_ms: number;
};

/**
 * 단계가 시작되고 step_elapsed_ms가 지났을 때, 가장 최근 박자.
 * 마지막 3초에 들어섰으면 null (소리를 내지 않는다).
 */
export function tickTockBeat(
  duration_sec: number,
  step_elapsed_ms: number,
  interval_ms: number = TICKTOCK_INTERVAL_MS,
): TickTockBeat | null {
  if (step_elapsed_ms < 0 || interval_ms <= 0) return null;
  const n = Math.floor(step_elapsed_ms / interval_ms);
  const at = n * interval_ms;
  // 박자가 울리는 순간에 남은 시간이 3초보다 길어야 한다.
  if (duration_sec * 1000 - at <= TICKTOCK_QUIET_MS) return null;
  return { n, kind: n % 2 === 0 ? 'tick' : 'tock', late_ms: step_elapsed_ms - at };
}
