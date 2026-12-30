import type { Clip } from '../../domain/sound/cues';
import type { VoiceId } from '../../domain/timer/types';

/** 소리 재생. 구현은 web.ts(Web Audio)에 있다 */
export interface SoundPlayer {
  /**
   * 소리를 낼 준비를 한다. 사용자가 화면을 누르는 순간(시작, 재개, 사운드 고르기)에 불러야 한다.
   * iPhone은 그때만 소리를 허용한다.
   */
  unlock(): void;
  /**
   * 소리를 차례로 낸다. voice는 음성 알림의 목소리(없으면 여성), gap_ms는 소리와 소리 사이의 간격.
   * wait가 true면 음성 파일을 아직 읽는 중일 때 다 읽을 때까지 기다렸다가 낸다 (미리 듣기).
   */
  play(clips: Clip[], options?: { voice?: VoiceId; gap_ms?: number; wait?: boolean }): void;
  /** 지금 나는 소리와 예약된 소리를 모두 끈다 */
  stop(): void;
}
