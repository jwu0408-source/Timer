import type { Step } from '../timer/sequence';
import type { CueType, SoundCueType, SoundOptions, TimerType } from '../timer/types';
import { roundSound, soundFor, type SoundId } from './sounds';
import type { TickTockClip } from './ticktock';

// 알림 계획 (CLAUDE.md 5.4): 어느 시점에 무슨 소리를 내는지 정한다.
// 여기서는 소리의 이름(Clip)만 정하고, 실제 재생은 infra/audio가 한다.

/** 음성 8개. "라운드 종료"는 2026-12-31부터 쓰지 않는다 */
export type VoiceClip =
  | 'v3'
  | 'v2'
  | 'v1'
  | 'v_start' // "시작"
  | 'v_rest' // "휴식"
  | 'v_prepare' // "준비". 준비 시간이 시작될 때 말한다 (끝날 때는 "시작")
  | 'v_set_end' // "세트 종료"
  | 'v_cycle_end'; // "사이클 종료"

/** 재생할 수 있는 소리 하나. 효과음은 사운드 id를 그대로 쓴다 */
export type Clip =
  | VoiceClip
  | 'tick'
  | SoundId
  | 'finish'
  | 'start_beep' // 준비가 시작될 때의 길고 강한 "삐이-"
  | TickTockClip; // 째깍 소리 (ticktock.ts)

export const VOICE_CLIPS: readonly VoiceClip[] = [
  'v3',
  'v2',
  'v1',
  'v_start',
  'v_rest',
  'v_prepare',
  'v_set_end',
  'v_cycle_end',
];

/** 기본 알림(음성)이 끝나는 순간에 하는 말 */
const DEFAULT_WORD: Record<Exclude<SoundCueType, 'ROUND'>, VoiceClip> = {
  // 준비가 끝나는 순간은 운동이 시작되는 순간이라 "시작"이라고 말한다 (2026-12-30 사용자 결정).
  PREPARE: 'v_start',
  WORK: 'v_start',
  REST: 'v_rest',
  CYCLE: 'v_cycle_end',
};

const COUNT: Record<number, VoiceClip> = { 3: 'v3', 2: 'v2', 1: 'v1' };

/** 운동 종료(축하) 알림의 길이. 이 시간이 지나면 종료 화면에서 대기로 돌아간다 */
export const FINISH_CUE_MS = 3000;

/** 진동: 전환 순간에 한 번, 종료 때 길게 (ms) */
export const TRANSITION_VIBRATION: number[] = [200];
export const FINISH_VIBRATION: number[] = [400, 120, 400, 120, 800];

/**
 * TimerStarted: 준비 시간이 시작되는 순간 길고 강한 "삐이-"를 한 번 내고, 그 소리가 끝난 뒤에 "준비"라고 말한다.
 * 준비가 꺼져 있으면 아무 소리도 내지 않는다.
 */
export function startClips(timer: { prepare_enabled: boolean }): Clip[] {
  return timer.prepare_enabled ? ['start_beep', 'v_prepare'] : [];
}

/** "삐이-"가 끝나고 "준비"라고 말하기까지의 틈 (ms). 두 소리가 겹치지 않게 한다 */
export const START_BEEP_GAP_MS = 80;

/** 알림 계획에 필요한 타이머의 설정 */
export type CueTimer = { type: TimerType; sound_options: SoundOptions };

type WordCue = Exclude<SoundCueType, 'ROUND'>;
const isWordCue = (cue: CueType): cue is WordCue =>
  cue !== 'SET_END' && cue !== 'FINISH' && cue !== 'ROUND';

/** 그 알림에 고른 효과음. 기본 알림이거나 바꿀 수 없는 알림이면 null */
function effectFor(options: SoundOptions, cue: CueType | undefined): SoundId | null {
  return cue && isWordCue(cue) ? soundFor(options, cue) : null;
}

/**
 * IntervalEnding: 단계가 끝나기 3, 2, 1초 전에 내는 소리.
 * 기본 알림은 "3", "2", "1"을 말하고, 효과음을 고른 알림은 짧은 틱을 낸다.
 * 세트 종료와 운동 종료는 바꿀 수 없으므로 언제나 음성으로 센다.
 * 다음 라운드로 넘어갈 때는 "라운드" 알림음이 아니라 시작할 구간의 알림에 맞춰 센다.
 */
export function countdownClip(
  step: Pick<Step, 'end_cues'>,
  timer: CueTimer,
  seconds_left: number,
): Clip | null {
  if (!(seconds_left in COUNT)) return null;
  const cue = step.end_cues.find((c) => c !== 'ROUND');
  return effectFor(timer.sound_options, cue) ? 'tick' : COUNT[seconds_left];
}

/**
 * IntervalCompleted, TimerFinished: 단계가 끝나는 순간에 차례로 내는 소리.
 * 사이클의 마지막 세트에서는 "세트 종료" 바로 뒤에 사이클 알림이 이어진다.
 * 같은 세트의 다음 라운드로 넘어갈 때: 커스텀은 "라운드" 알림음(기본 벨)을 한 번 내고
 * 이어서 시작할 구간의 알림을 낸다. 타바타와 라운드 타이머는 시작할 구간의 알림만 낸다.
 * 소리는 앞의 것이 끝난 뒤에 다음 것이 나므로 겹치지 않는다.
 */
export function completionClips(step: Pick<Step, 'end_cues'>, timer: CueTimer): Clip[] {
  const clips: Clip[] = [];
  for (const cue of step.end_cues) {
    if (cue === 'FINISH') clips.push('finish');
    else if (cue === 'SET_END') clips.push('v_set_end');
    else if (cue === 'ROUND') {
      if (timer.type === 'CUSTOM') clips.push(roundSound(timer.sound_options));
    } else clips.push(effectFor(timer.sound_options, cue) ?? DEFAULT_WORD[cue]);
  }
  return clips;
}

/** 사운드 목록에서 눌렀을 때 한 번 들려주는 소리 */
export function previewClips(cue: SoundCueType, sound: SoundId | null): Clip[] {
  if (sound) return [sound];
  if (cue === 'ROUND') return [roundSound({})]; // "라운드"는 음성이 없다
  // 기본 알림은 실제로 들리는 대로 "3, 2, 1"과 그 알림의 말을 들려준다. 사이클은 세지 않는다.
  return cue === 'CYCLE' ? [DEFAULT_WORD[cue]] : ['v3', 'v2', 'v1', DEFAULT_WORD[cue]];
}

/** 목소리를 골랐을 때 들려주는 말: "삼, 이, 일, 시작" */
export const VOICE_PREVIEW: Clip[] = ['v3', 'v2', 'v1', 'v_start'];
