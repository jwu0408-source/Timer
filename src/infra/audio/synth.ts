import type { Clip } from '../../domain/sound/cues';
import { TICKTOCK, type TickTockClip } from '../../domain/sound/ticktock';

// 효과음을 직접 만든다 (틱, 비프, 벨, 휘슬, 부저, 축하 소리).
// 음원 파일을 쓰지 않으므로 라이선스 문제가 없다. 소리를 바꾸려면 이 파일의 숫자를 고친다.

export type SynthClip = Extract<
  Clip,
  'tick' | 'beep' | 'bell' | 'whistle' | 'buzzer' | 'finish' | 'start_beep' | TickTockClip
>;

/** 음성과 효과음의 크기 (최대값). 음성 파일도 이 크기로 맞춰져 있다 */
export const FULL_LEVEL = 0.9;
// 째깍 소리의 크기와 음높이는 domain/sound/ticktock.ts의 TICKTOCK에 모여 있다.
// 여기서는 가장 큰 크기로 만들어 두고, 재생할 때 그 값에 맞춰 줄인다.

const TAU = Math.PI * 2;

/** 처음과 끝을 부드럽게 해서 딱 소리가 나지 않게 한다 */
function fade(t: number, dur: number, attack: number, release: number): number {
  return Math.min(1, t / attack, Math.max(0, dur - t) / release);
}

function render(
  sr: number,
  dur: number,
  fn: (t: number, i: number) => number,
  level: number = FULL_LEVEL,
): Float32Array {
  const out = new Float32Array(Math.ceil(sr * dur));
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] = fn(i / sr, i);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  // 체육관에서도 들리게 크기를 맞춘다.
  const gain = peak > 0 ? level / peak : 1;
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return out;
}

/** 짧은 틱: 3초 전부터 세는 소리 */
const tick = (sr: number) =>
  render(sr, 0.07, (t) => Math.sin(TAU * 1100 * t) * Math.exp(-t * 55) * fade(t, 0.07, 0.002, 0.01));

/**
 * 준비가 시작될 때의 "삐이-": 0.7초 동안 이어지는 길고 강한 소리. 경기 시작 신호처럼 또렷하다.
 * 음성과 같은 크기(0.9)로 맞추므로 소리가 깨지지 않는다.
 */
const start_beep = (sr: number) =>
  render(sr, 0.7, (t) => {
    // 배음을 얹어 작은 스피커에서도 또렷하게 들리게 한다.
    const tone =
      Math.sin(TAU * 1000 * t) + 0.45 * Math.sin(TAU * 2000 * t) + 0.3 * Math.sin(TAU * 3000 * t) + 0.12 * Math.sin(TAU * 5000 * t);
    return tone * fade(t, 0.7, 0.006, 0.05);
  });

/** 차분한 째깍 소리 (준비, 휴식, 쿨다운): 시계처럼 아주 짧게 딱 하는 소리 */
const clock = (sr: number, hz: number) =>
  render(
    sr,
    0.035,
    (t) => (Math.sin(TAU * hz * t) + 0.5 * Math.sin(TAU * hz * 2.7 * t)) * Math.exp(-t * 160) * fade(t, 0.035, 0.0005, 0.008),
  );
const clock_tick = (sr: number) => clock(sr, TICKTOCK.calm.tick.hz);
const clock_tock = (sr: number) => clock(sr, TICKTOCK.calm.tock.hz);

/** 급박한 째깍 소리 (운동): 더 짧고 날카롭다 */
const clock_sharp = (sr: number) => {
  const hz = TICKTOCK.work.hz;
  return render(
    sr,
    0.018,
    (t) => (Math.sin(TAU * hz * t) + 0.6 * Math.sin(TAU * hz * 1.9 * t)) * Math.exp(-t * 330) * fade(t, 0.018, 0.0003, 0.004),
  );
};

/** 비프: 짧은 전자음 */
const beep = (sr: number) =>
  render(sr, 0.45, (t) => {
    const tone = Math.sin(TAU * 880 * t) + 0.25 * Math.sin(TAU * 1760 * t);
    return tone * fade(t, 0.45, 0.005, 0.06);
  });

/** 벨: 복싱 벨처럼 한 번 "땡" 하고 울림이 남는다 */
const bell = (sr: number) => {
  const partials = [
    { f: 640, a: 1.0, d: 2.2 },
    { f: 1284, a: 0.6, d: 3.0 },
    { f: 1766, a: 0.45, d: 3.8 },
    { f: 2590, a: 0.3, d: 5.0 },
    { f: 3460, a: 0.2, d: 6.5 },
    { f: 5010, a: 0.12, d: 9.0 },
  ];
  return render(sr, 1.6, (t) => {
    let v = 0;
    for (const p of partials) v += p.a * Math.sin(TAU * p.f * t) * Math.exp(-t * p.d);
    return v * fade(t, 1.6, 0.001, 0.15);
  });
};

/** 휘슬: 호루라기처럼 떨리는 높은 소리 */
const whistle = (sr: number) => {
  let phase = 0;
  let noise = 0;
  return render(sr, 0.85, (t) => {
    // 호루라기 안의 구슬이 만드는 떨림
    const trill = Math.sin(TAU * 42 * t);
    phase += (TAU * (2850 + 190 * trill)) / sr;
    noise = 0.7 * noise + 0.3 * (Math.random() * 2 - 1);
    const tone = Math.sin(phase) + 0.2 * Math.sin(2 * phase);
    return (tone * (0.78 + 0.22 * trill) + 0.12 * noise) * fade(t, 0.85, 0.02, 0.07);
  });
};

/** 부저: 경기 종료 부저처럼 낮고 거친 소리 */
const buzzer = (sr: number) =>
  render(sr, 1.0, (t) => {
    let v = 0;
    // 휴대폰 스피커로도 들리게 배음을 많이 넣는다.
    for (const base of [233, 236.5]) {
      for (let h = 1; h <= 13; h += 2) v += Math.sin(TAU * base * h * t) / h;
    }
    return v * fade(t, 1.0, 0.01, 0.05);
  });

/** 축하 소리: 올라가는 네 음 뒤에 밝은 화음. 다른 알림과 뚜렷이 다르다 */
const finish = (sr: number) => {
  const note = (f: number, t: number, decay: number) =>
    t < 0
      ? 0
      : (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * 2 * f * t) + 0.15 * Math.sin(TAU * 3 * f * t)) *
        Math.exp(-t * decay) *
        Math.min(1, t / 0.005);
  const C5 = 523.25;
  const E5 = 659.25;
  const G5 = 783.99;
  const C6 = 1046.5;
  return render(sr, 2.6, (t) => {
    const run = note(C5, t, 9) + note(E5, t - 0.14, 9) + note(G5, t - 0.28, 9) + note(C6, t - 0.42, 7);
    const c = t - 0.62;
    const chord = 0.8 * (note(C5, c, 1.6) + note(E5, c, 1.6) + note(G5, c, 1.6) + note(C6, c, 1.4));
    return (run + chord) * fade(t, 2.6, 0.002, 0.25);
  });
};

export const SYNTH: Record<SynthClip, (sampleRate: number) => Float32Array> = {
  tick,
  beep,
  bell,
  whistle,
  buzzer,
  finish,
  start_beep,
  clock_tick,
  clock_tock,
  clock_sharp,
};
