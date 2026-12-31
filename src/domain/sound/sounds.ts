import type { SoundCueType, SoundOptions, TimerType, VoiceId } from '../timer/types';

// 사운드 목록 (CLAUDE.md 5.4). 코드 안의 고정 목록이다.
// 사운드 id는 앱 버전이 바뀌어도 유지한다. 알림 계획(어느 시점에 무슨 소리)은 M3에서 더한다.

export const SOUNDS = [
  { id: 'beep', name: '비프' },
  { id: 'bell', name: '벨' },
  { id: 'whistle', name: '휘슬' },
  { id: 'buzzer', name: '부저' },
] as const;

export type SoundId = (typeof SOUNDS)[number]['id'];

/** 사운드 목록의 첫 줄. 음성 알림이며 저장할 때는 설정 줄을 지운다 */
export const DEFAULT_SOUND_NAME = '기본 알림';

export const SOUND_CUE_TYPES: readonly SoundCueType[] = [
  'PREPARE',
  'WORK',
  'REST',
  'ROUND',
  'CYCLE',
];

export const SOUND_CUE_NAMES: Record<SoundCueType, string> = {
  PREPARE: '준비',
  WORK: '운동',
  REST: '휴식',
  ROUND: '라운드',
  CYCLE: '사이클',
};

/** "라운드" 알림음은 음성이 없다. 바꾸지 않았으면 벨이다 (2026-12-31 사용자 결정) */
export const ROUND_DEFAULT_SOUND: SoundId = 'bell';

/** 사운드 편집 화면에 보이는 알림 종류. "라운드"는 커스텀 타이머에만 있다 */
export function soundCueTypesFor(type: TimerType): readonly SoundCueType[] {
  return type === 'CUSTOM' ? SOUND_CUE_TYPES : SOUND_CUE_TYPES.filter((c) => c !== 'ROUND');
}

/** "라운드" 알림음. 저장된 값이 없으면(기본 음성이던 예전 타이머 포함) 벨, 직접 고른 효과음은 그대로 */
export function roundSound(options: SoundOptions): SoundId {
  return soundFor(options, 'ROUND') ?? ROUND_DEFAULT_SOUND;
}

/** 그 알림을 기본값에서 바꿨는지. "라운드"는 벨이 기본값이다 */
export function isSoundChanged(options: SoundOptions, cue: SoundCueType): boolean {
  const id = soundFor(options, cue);
  return cue === 'ROUND' ? id !== null && id !== ROUND_DEFAULT_SOUND : id !== null;
}

/** 이 타이머에서 기본값과 다르게 바꾼 알림음의 수 */
export function changedSoundCount(type: TimerType, options: SoundOptions): number {
  return soundCueTypesFor(type).filter((cue) => isSoundChanged(options, cue)).length;
}

export function isSoundId(id: unknown): id is SoundId {
  return SOUNDS.some((s) => s.id === id);
}

/** 앱에서 빠진 사운드 id나 모르는 알림 종류를 걸러 낸다. 걸러진 알림은 기본 알림이 된다 */
export function sanitizeSoundOptions(options: SoundOptions | undefined): SoundOptions {
  const out: SoundOptions = {};
  for (const cue of SOUND_CUE_TYPES) {
    const id = options?.[cue];
    if (isSoundId(id)) out[cue] = id;
  }
  return out;
}

/** 그 알림 종류에 고른 사운드. 기본 알림이면 null */
export function soundFor(options: SoundOptions, cue: SoundCueType): SoundId | null {
  const id = options[cue];
  return isSoundId(id) ? id : null;
}

/** ChangeSoundOption: 한 알림 종류의 사운드를 바꾼다. null이면 기본 알림으로 되돌린다 */
export function changeSoundOption(
  options: SoundOptions,
  cue: SoundCueType,
  sound: SoundId | null,
): SoundOptions {
  const out = { ...options };
  // 기본값으로 되돌리면 설정 줄을 지운다. "라운드"의 기본값은 벨이다.
  if (sound === null || (cue === 'ROUND' && sound === ROUND_DEFAULT_SOUND)) delete out[cue];
  else out[cue] = sound;
  return out;
}

/** 화면에 보여 줄 사운드 이름 */
export function soundName(options: SoundOptions, cue: SoundCueType): string {
  const id = cue === 'ROUND' ? roundSound(options) : soundFor(options, cue);
  return SOUNDS.find((s) => s.id === id)?.name ?? DEFAULT_SOUND_NAME;
}

// ── 목소리 ───────────────────────────────────────────────────
// 기본 알림(음성)의 목소리. 세트 종료를 포함한 모든 음성 알림에 똑같이 적용된다.
// 효과음을 고른 알림은 목소리와 상관없이 효과음이 난다.

export const VOICES: readonly { id: VoiceId; name: string }[] = [
  { id: 'female', name: '여성' },
  { id: 'male', name: '남성' },
];

export const DEFAULT_VOICE: VoiceId = 'female';

/** 저장된 값을 목소리로 읽는다. 값이 없거나(예전 타이머) 모르는 값이면 여성 */
export function voiceOf(value: unknown): VoiceId {
  return VOICES.some((v) => v.id === value) ? (value as VoiceId) : DEFAULT_VOICE;
}
