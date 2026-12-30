import {
  FINISH_VIBRATION,
  TRANSITION_VIBRATION,
  completionClips,
  countdownClip,
  previewClips,
  START_BEEP_GAP_MS,
  startClips,
  VOICE_PREVIEW,
} from '../domain/sound/cues';
import type { SoundId } from '../domain/sound/sounds';
import type { SoundCueType, VoiceId } from '../domain/timer/types';
import { platform, soundPlayer } from './services';
import { onTimerEvent } from './timerEvents';

// 사운드 쪽 (CLAUDE.md 4장). TimerRun이 내는 이벤트를 받아 소리와 진동으로 알린다.
// 타이머 화면은 소리를 직접 고르지 않는다. 어떤 소리를 낼지는 알림 계획(domain/sound/cues.ts)이 정하고,
// 타이머마다의 알림음 설정(sound_options)과 목소리(voice)는 이벤트와 함께 오는 타이머에서 읽는다 (FR-16).

/** 미리 듣기에서 "3", "2", "1" 사이의 간격 (ms) */
const PREVIEW_GAP_MS = 350;

export function startSoundDirector(): () => void {
  return onTimerEvent((timer, event) => {
    switch (event.type) {
      case 'TimerStarted':
        // 사용자가 버튼을 누른 바로 그 순간이다. 이때 오디오를 준비한다.
        soundPlayer.unlock();
        // 준비 시간이 시작되면 길고 강한 "삐이-", 그 소리가 끝난 뒤에 "준비". 음성을 아직 읽는 중이면 다 읽고 낸다.
        soundPlayer.play(startClips(timer), { voice: timer.voice, gap_ms: START_BEEP_GAP_MS, wait: true });
        break;
      case 'TimerResumed':
        soundPlayer.unlock();
        break;
      case 'TickTock':
        // 째깍 소리는 타이머마다 켜고 끈다. 값이 없는 예전 타이머는 켜짐이다.
        if (timer.ticktock !== false) {
          const { clip, level, pitch } = event.beat;
          soundPlayer.click({ clip, level, pitch, delay_ms: event.delay_ms });
        }
        break;
      case 'IntervalEnding': {
        const clip = countdownClip(event.step, timer.sound_options, event.seconds_left);
        if (clip) soundPlayer.play([clip], { voice: timer.voice });
        break;
      }
      case 'IntervalCompleted':
        soundPlayer.play(completionClips(event.step, timer.sound_options), { voice: timer.voice });
        platform.vibrate(TRANSITION_VIBRATION);
        break;
      case 'TimerFinished':
        // 운동 종료: 축하 소리 한 번, 진동은 길게.
        soundPlayer.stop();
        soundPlayer.play(['finish']);
        platform.vibrate(FINISH_VIBRATION);
        break;
      case 'TimerPaused':
      case 'TimerReset':
      case 'IntervalSkipped':
      case 'TimerAbandoned':
        // 세던 소리를 끊는다.
        soundPlayer.stop();
        break;
    }
  });
}

/** ChangeSoundOption: 사운드 목록에서 누른 소리를 한 번 들려준다. null은 기본 알림(고른 목소리로) */
export function previewSound(cue: SoundCueType, sound: SoundId | null, voice: VoiceId): void {
  soundPlayer.unlock();
  soundPlayer.stop();
  soundPlayer.play(previewClips(cue, sound), { voice, gap_ms: sound ? 0 : PREVIEW_GAP_MS, wait: true });
}

/** 목소리를 골랐을 때 "삼, 이, 일, 시작"을 그 목소리로 들려준다 */
export function previewVoice(voice: VoiceId): void {
  soundPlayer.unlock();
  soundPlayer.stop();
  soundPlayer.play(VOICE_PREVIEW, { voice, gap_ms: PREVIEW_GAP_MS, wait: true });
}

/** 화면을 떠날 때 들려주던 소리를 끈다 */
export function stopPreview(): void {
  soundPlayer.stop();
}
