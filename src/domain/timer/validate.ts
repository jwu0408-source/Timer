import { LIMITS, type Timer } from './types';

export type TimerErrorCode =
  | 'NAME_REQUIRED'
  | 'NAME_TOO_LONG'
  | 'DURATION_RANGE'
  | 'INTERVAL_NAME_REQUIRED'
  | 'INTERVAL_NAME_TOO_LONG'
  | 'INTERVAL_REQUIRED'
  | 'REPEAT_RANGE'
  | 'FIXED_INTERVALS';

export type TimerError = {
  code: TimerErrorCode;
  /** 오류가 난 입력. 예: 'name', 'prepare_sec', 'intervals.1.duration_sec' */
  field: string;
  /** 그 입력 아래에 보여 줄 문구 */
  message: string;
};

export const TIMER_ERROR_MESSAGES: Record<TimerErrorCode, string> = {
  NAME_REQUIRED: '이름을 입력해 주세요',
  NAME_TOO_LONG: '이름은 20자까지 넣을 수 있습니다',
  DURATION_RANGE: '시간은 1초부터 99분 59초까지 넣을 수 있습니다',
  INTERVAL_NAME_REQUIRED: '구간 이름을 입력해 주세요',
  INTERVAL_NAME_TOO_LONG: '구간 이름은 20자까지 넣을 수 있습니다',
  INTERVAL_REQUIRED: '구간이 하나는 있어야 합니다',
  REPEAT_RANGE: '반복은 1회부터 99회까지 넣을 수 있습니다',
  FIXED_INTERVALS: '타바타와 라운드는 운동 1개와 휴식 1개로 고정입니다',
};

export class TimerValidationError extends Error {
  constructor(public readonly errors: TimerError[]) {
    super(errors.map((e) => `${e.field}: ${e.message}`).join(', '));
    this.name = 'TimerValidationError';
  }
}

/** 글자 수 (이모지 같은 글자도 1자로 센다) */
export function charLength(s: string): number {
  return [...s].length;
}

function inRange(v: number, min: number, max: number): boolean {
  return Number.isInteger(v) && v >= min && v <= max;
}

/** 타이머 값 검사. 오류가 없으면 빈 배열 */
export function validateTimer(timer: Timer): TimerError[] {
  const errors: TimerError[] = [];
  const add = (code: TimerErrorCode, field: string) =>
    errors.push({ code, field, message: TIMER_ERROR_MESSAGES[code] });
  const duration = (v: number) => inRange(v, LIMITS.DURATION_MIN_SEC, LIMITS.DURATION_MAX_SEC);
  const repeat = (v: number) => inRange(v, LIMITS.REPEAT_MIN, LIMITS.REPEAT_MAX);

  if (timer.name.trim() === '') add('NAME_REQUIRED', 'name');
  else if (charLength(timer.name) > LIMITS.NAME_MAX) add('NAME_TOO_LONG', 'name');

  // 꺼져 있어도 값은 남기므로 항상 검사한다.
  if (!duration(timer.prepare_sec)) add('DURATION_RANGE', 'prepare_sec');
  if (!duration(timer.cooldown_sec)) add('DURATION_RANGE', 'cooldown_sec');

  if (!repeat(timer.round_count)) add('REPEAT_RANGE', 'round_count');
  if (!repeat(timer.set_count)) add('REPEAT_RANGE', 'set_count');
  if (!repeat(timer.cycle_count)) add('REPEAT_RANGE', 'cycle_count');

  if (timer.intervals.length === 0) add('INTERVAL_REQUIRED', 'intervals');
  if (timer.type !== 'CUSTOM') {
    const [a, b] = timer.intervals;
    if (timer.intervals.length !== 2 || a?.type !== 'WORK' || b?.type !== 'REST') {
      add('FIXED_INTERVALS', 'intervals');
    }
  }
  timer.intervals.forEach((iv, i) => {
    if (iv.name.trim() === '') add('INTERVAL_NAME_REQUIRED', `intervals.${i}.name`);
    else if (charLength(iv.name) > LIMITS.NAME_MAX) {
      add('INTERVAL_NAME_TOO_LONG', `intervals.${i}.name`);
    }
    if (!duration(iv.duration_sec)) add('DURATION_RANGE', `intervals.${i}.duration_sec`);
  });
  return errors;
}

/** 오류가 있으면 TimerValidationError를 던진다 */
export function assertValidTimer(timer: Timer): void {
  const errors = validateTimer(timer);
  if (errors.length > 0) throw new TimerValidationError(errors);
}
