import { VOICE_CLIPS, type Clip, type VoiceClip } from '../../domain/sound/cues';
import { DEFAULT_VOICE, VOICES } from '../../domain/sound/sounds';
import type { VoiceId } from '../../domain/timer/types';
import { TICKTOCK } from '../../domain/sound/ticktock';
import { FULL_LEVEL, SYNTH, type SynthClip } from './synth';
import type { SoundPlayer } from './types';

// Web Audio로 소리를 낸다 (CLAUDE.md 5.4 재생 구현).
// M0에서 iPhone으로 확인한 방식 그대로다: 사용자가 화면을 누르는 순간 AudioContext를 만들고
// resume한 뒤, 미리 준비한 버퍼를 재생한다. 이 방식은 음악 앱의 재생을 멈추지 않는다.
// <audio> 요소나 오디오 세션 설정처럼 음악을 가로챌 수 있는 방법은 쓰지 않는다.

/** 음성 파일 이름. 목소리마다 public/sounds/voice/female, male 아래에 둔다 (예: female/3.wav) */
const VOICE_FILES: Record<VoiceClip, string> = {
  v3: '3',
  v2: '2',
  v1: '1',
  v_start: 'start',
  v_rest: 'rest',
  v_prepare: 'prepare',
  v_set_end: 'set-end',
  v_round_end: 'round-end',
  v_cycle_end: 'cycle-end',
};
/** 이 순서로 찾아보고 먼저 읽히는 파일을 쓴다 */
const VOICE_EXTENSIONS = ['wav', 'm4a', 'mp3'];

/** 음성 파일이 없을 때 대신 내는 소리: 숫자는 틱, 말은 비프 */
const fallbackFor = (clip: VoiceClip): SynthClip =>
  clip === 'v3' || clip === 'v2' || clip === 'v1' ? 'tick' : 'beep';

const isVoice = (clip: Clip): clip is VoiceClip => (VOICE_CLIPS as readonly string[]).includes(clip);

/** 효과음을 만들 때의 표본 수(1초당). 기기의 값과 달라도 브라우저가 맞춰서 재생한다 */
const SYNTH_RATE = 44100;

export function createWebSoundPlayer(baseUrl: string = import.meta.env.BASE_URL): SoundPlayer {
  let ctx: AudioContext | null = null;

  // 효과음은 앱을 열고 잠깐 뒤에 하나씩 미리 만들어 둔다.
  // 시작 버튼을 누르는 순간에 만들면 0.1초 넘게 걸려서 화면이 멈칫하고 첫 소리가 늦는다.
  const synthData = new Map<SynthClip, Float32Array>();
  const synthOf = (clip: SynthClip): Float32Array => {
    let data = synthData.get(clip);
    if (!data) {
      data = SYNTH[clip](SYNTH_RATE);
      synthData.set(clip, data);
    }
    return data;
  };
  const pending = Object.keys(SYNTH) as SynthClip[];
  const warmUp = () => {
    const clip = pending.shift();
    if (!clip) return;
    synthOf(clip);
    setTimeout(warmUp, 30);
  };
  setTimeout(warmUp, 400);

  /** 효과음은 이름 그대로, 음성은 "목소리:이름"으로 넣어 둔다 */
  const buffers = new Map<string, AudioBuffer>();
  const voiceKey = (voice: VoiceId, clip: VoiceClip) => `${voice}:${clip}`;
  let voicesLoaded: Promise<void> = Promise.resolve();
  let playing: AudioBufferSourceNode[] = [];
  /** 음성이 나오는 구간들 (오디오 시계 기준, 초). 이 동안의 째깍 소리는 줄여서 낸다 */
  let voiceSpans: { from: number; to: number }[] = [];
  /** stop을 부르면 올라간다. 기다렸다 내려던 소리가 뒤늦게 나지 않게 한다 */
  let generation = 0;

  async function loadVoice(context: AudioContext, voice: VoiceId, clip: VoiceClip): Promise<void> {
    for (const ext of VOICE_EXTENSIONS) {
      try {
        const res = await fetch(`${baseUrl}sounds/voice/${voice}/${VOICE_FILES[clip]}.${ext}`);
        if (!res.ok) continue;
        // 파일이 없을 때 첫 화면을 대신 돌려주는 호스팅도 있다. 그러면 여기서 읽기에 실패한다.
        // 앞뒤 무음과 크기는 파일에서 이미 맞춰져 있어서 그대로 쓴다.
        buffers.set(voiceKey(voice, clip), await context.decodeAudioData(await res.arrayBuffer()));
        return;
      } catch {
        // 다음 확장자를 찾아본다.
      }
    }
  }

  function ensureContext(): AudioContext | null {
    if (ctx) return ctx;
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const context = new Ctor();
    ctx = context;
    for (const clip of Object.keys(SYNTH) as SynthClip[]) {
      const data = synthOf(clip);
      const buffer = context.createBuffer(1, data.length, SYNTH_RATE);
      buffer.getChannelData(0).set(data);
      buffers.set(clip, buffer);
    }
    voicesLoaded = Promise.all(
      VOICES.flatMap((v) => VOICE_CLIPS.map((clip) => loadVoice(context, v.id, clip))),
    ).then(() => {});
    return context;
  }

  /** 음성은 고른 목소리의 것을 찾는다. 파일이 없으면 틱이나 비프로 대신한다 */
  function resolve(clip: Clip, voice: VoiceId): { buffer: AudioBuffer | undefined; played: string } {
    if (!isVoice(clip)) return { buffer: buffers.get(clip), played: clip };
    const key = voiceKey(voice, clip);
    const found = buffers.get(key);
    if (found) return { buffer: found, played: key };
    return { buffer: buffers.get(fallbackFor(clip)), played: `${key}(없어서 ${fallbackFor(clip)})` };
  }

  function schedule(context: AudioContext, clips: Clip[], voice: VoiceId, gap_ms: number): void {
    let at = context.currentTime + 0.01;
    for (const clip of clips) {
      const { buffer, played } = resolve(clip, voice);
      if (!buffer) continue;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start(at);
      source.onended = () => {
        playing = playing.filter((s) => s !== source);
      };
      playing.push(source);
      if (isVoice(clip)) voiceSpans.push({ from: at - 0.05, to: at + buffer.duration + 0.05 });
      at += buffer.duration + gap_ms / 1000;
      if (import.meta.env.DEV) {
        // 개발 중 확인용 기록: 실제로 무슨 소리를 냈는지
        const w = window as unknown as { __soundLog?: string[] };
        (w.__soundLog ??= []).push(played);
      }
    }
  }

  return {
    unlock() {
      const context = ensureContext();
      // 전화나 다른 앱 때문에 멈춰 있었으면 다시 깨운다.
      if (context && context.state !== 'running') void context.resume().catch(() => {});
    },

    play(clips, options = {}) {
      const context = ensureContext();
      if (!context || clips.length === 0) return;
      if (context.state !== 'running') void context.resume().catch(() => {});
      const gap_ms = options.gap_ms ?? 60;
      const voice = options.voice ?? DEFAULT_VOICE;
      if (!options.wait) {
        schedule(context, clips, voice, gap_ms);
        return;
      }
      const mine = generation;
      void voicesLoaded.then(() => {
        if (mine === generation) schedule(context, clips, voice, gap_ms);
      });
    },

    click({ clip, level, pitch, delay_ms }) {
      const context = ctx; // 째깍 소리 때문에 오디오를 새로 열지는 않는다
      const buffer = buffers.get(clip);
      if (!context || !buffer) return;
      const at = context.currentTime + 0.005 + Math.max(0, delay_ms) / 1000;
      voiceSpans = voiceSpans.filter((s) => s.to > context.currentTime);
      const overVoice = voiceSpans.some((s) => at >= s.from && at <= s.to);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = pitch;
      const gain = context.createGain();
      // 버퍼는 가장 큰 크기(FULL_LEVEL)로 만들어져 있다. 원하는 크기만큼만 남긴다.
      gain.gain.value = Math.min(1, (level / FULL_LEVEL) * (overVoice ? TICKTOCK.duck : 1));
      source.connect(gain).connect(context.destination);
      source.start(at);
      source.onended = () => {
        playing = playing.filter((s) => s !== source);
      };
      playing.push(source);
      if (import.meta.env.DEV) {
        const w = window as unknown as { __soundLog?: string[] };
        (w.__soundLog ??= []).push(`${clip}@${Math.round(gain.gain.value * FULL_LEVEL * 100) / 100}x${Math.round(pitch * 100) / 100}`);
      }
    },

    stop() {
      generation++;
      voiceSpans = [];
      for (const source of playing) {
        source.onended = null;
        try {
          source.stop();
        } catch {
          // 이미 끝난 소리
        }
      }
      playing = [];
    },
  };
}
