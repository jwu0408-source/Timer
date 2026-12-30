// 타이머 설정의 타입 (CLAUDE.md 6장). 화면과 플랫폼에 의존하지 않는다.

export type TimerType = 'TABATA' | 'ROUND' | 'CUSTOM';
export type IntervalType = 'WORK' | 'REST';

/** 사용자가 알림음을 바꿀 수 있는 알림 종류 */
export type SoundCueType = 'PREPARE' | 'WORK' | 'REST' | 'ROUND' | 'CYCLE';
/** 모든 알림 종류. 세트 종료와 운동 종료(축하)는 바꿀 수 없다 */
export type CueType = SoundCueType | 'SET_END' | 'FINISH';

export type Interval = {
  id: string;
  name: string; // 1~20자
  type: IntervalType;
  duration_sec: number; // 1~5999
};

export type SoundOptions = Partial<Record<SoundCueType, string>>;

/** 기본 알림(음성)의 목소리 */
export type VoiceId = 'female' | 'male';

export type Timer = {
  id: string;
  name: string; // 1~20자, 중복 허용
  type: TimerType; // 저장 후 변경 불가
  prepare_enabled: boolean;
  prepare_sec: number; // 1~5999. 꺼도 값은 남긴다
  round_count: number; // 1~99
  set_count: number; // 1~99
  cycle_count: number; // 1~99
  cooldown_enabled: boolean;
  cooldown_sec: number; // 1~5999. 꺼도 값은 남긴다
  intervals: Interval[]; // 배열 순서가 진행 순서
  sound_options: SoundOptions; // 바꾼 것만. 없으면 기본 알림
  voice: VoiceId; // 음성 알림의 목소리. 기본 여성. 이 값이 없는 예전 타이머는 여성으로 읽는다
  ticktock: boolean; // 째깍 소리. 기본 켜짐. 이 값이 없는 예전 타이머는 켜짐으로 읽는다
  last_used_at: string | null; // 마지막으로 시작을 누른 시각(UTC)
  created_at: string;
  updated_at: string;
};

export const LIMITS = {
  NAME_MAX: 20,
  DURATION_MIN_SEC: 1,
  DURATION_MAX_SEC: 5999, // 99분 59초
  REPEAT_MIN: 1,
  REPEAT_MAX: 99,
} as const;

export const TIMER_TYPE_NAMES: Record<TimerType, string> = {
  TABATA: '타바타',
  ROUND: '라운드',
  CUSTOM: '커스텀',
};

export const INTERVAL_TYPE_NAMES: Record<IntervalType, string> = {
  WORK: '운동',
  REST: '휴식',
};
