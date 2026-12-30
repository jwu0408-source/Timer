import { describe, expect, it } from 'vitest';
import { FINISH_CUE_MS } from '../../domain/sound/cues';
import { TICKTOCK } from '../../domain/sound/ticktock';
import { FULL_LEVEL, SYNTH } from './synth';

describe('직접 만든 효과음', () => {
  const sr = 44100;
  it('모두 소리가 있고, 찢어지지 않는 크기다', () => {
    for (const [name, make] of Object.entries(SYNTH)) {
      const data = make(sr);
      let peak = 0;
      for (const v of data) {
        expect(Number.isFinite(v), name).toBe(true);
        peak = Math.max(peak, Math.abs(v));
      }
      expect(peak, name).toBeGreaterThan(0.5);
      expect(peak, name).toBeLessThanOrEqual(0.9001);
    }
  });

  it('준비 시작의 "삐이-"는 0.7초쯤 이어지고, 음성만큼 크되 깨지지 않는다', () => {
    const beep = SYNTH.start_beep(sr);
    expect(beep.length / sr).toBeCloseTo(0.7, 2);
    const peak = beep.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(peak).toBeCloseTo(FULL_LEVEL, 3); // 음성 파일의 최대값과 같다
    expect(peak).toBeLessThan(1); // 1을 넘으면 소리가 깨진다
    // 끝까지 힘 있게 이어진다: 가운데 0.5초 동안 소리가 줄어들지 않는다.
    const loud = (from: number, to: number) => {
      let m = 0;
      for (let i = Math.floor(from * sr); i < Math.floor(to * sr); i++) m = Math.max(m, Math.abs(beep[i]));
      return m;
    };
    expect(loud(0.1, 0.2)).toBeGreaterThan(0.85);
    expect(loud(0.5, 0.6)).toBeGreaterThan(0.85);
  });

  it('째깍 소리는 아주 짧고, 운동 구간의 소리가 더 짧고 날카롭다', () => {
    const crossings = (d: Float32Array) => d.reduce((c, v, i) => c + (i > 0 && v * d[i - 1] < 0 ? 1 : 0), 0);
    const tick = SYNTH.clock_tick(sr);
    const tock = SYNTH.clock_tock(sr);
    const sharp = SYNTH.clock_sharp(sr);
    expect(tick.length / sr).toBeLessThan(0.1);
    expect(sharp.length).toBeLessThan(tick.length); // 더 짧다
    expect(sharp.length / sr).toBeLessThan(TICKTOCK.work.interval_ms / 1000 / 4); // 0.25초 간격에도 겹치지 않는다
    // 높은 소리는 같은 시간에 0을 더 자주 지난다.
    expect(crossings(tock) / tock.length).toBeLessThan(crossings(tick) / tick.length);
    expect(crossings(sharp) / sharp.length).toBeGreaterThan(crossings(tick) / tick.length);
  });

  it('틱은 1초 안에 세 번 셀 수 있게 짧고, 축하 소리는 2~3초다', () => {
    expect(SYNTH.tick(sr).length / sr).toBeLessThan(0.2);
    const finishSec = SYNTH.finish(sr).length / sr;
    expect(finishSec).toBeGreaterThanOrEqual(2);
    expect(finishSec * 1000).toBeLessThanOrEqual(FINISH_CUE_MS);
  });
});
