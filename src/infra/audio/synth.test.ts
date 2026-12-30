import { describe, expect, it } from 'vitest';
import { FINISH_CUE_MS } from '../../domain/sound/cues';
import { CLOCK_TICK_LEVEL, CLOCK_TOCK_LEVEL, FULL_LEVEL, SYNTH } from './synth';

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
      if (name.startsWith('clock_')) continue; // 째깍 소리는 아래에서 따로 본다
      expect(peak, name).toBeGreaterThan(0.5);
      expect(peak, name).toBeLessThanOrEqual(0.9001);
    }
  });

  it('째깍 소리는 음성과 효과음보다 확실히 작고, 톡이 틱보다 작고 낮다', () => {
    const peakOf = (d: Float32Array) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const tick = SYNTH.clock_tick(sr);
    const tock = SYNTH.clock_tock(sr);
    expect(peakOf(tick)).toBeCloseTo(CLOCK_TICK_LEVEL, 3);
    expect(peakOf(tock)).toBeCloseTo(CLOCK_TOCK_LEVEL, 3);
    expect(CLOCK_TICK_LEVEL).toBeLessThanOrEqual(FULL_LEVEL / 3);
    expect(CLOCK_TOCK_LEVEL).toBeLessThan(CLOCK_TICK_LEVEL);
    // 0.5초 간격보다 훨씬 짧아서 서로 겹치지 않는다.
    expect(tick.length / sr).toBeLessThan(0.1);
    // 낮은 소리는 같은 시간에 0을 지나는 횟수가 적다.
    const crossings = (d: Float32Array) => d.reduce((c, v, i) => c + (i > 0 && v * d[i - 1] < 0 ? 1 : 0), 0);
    expect(crossings(tock)).toBeLessThan(crossings(tick));
    expect(SYNTH.blip(sr).length / sr).toBeLessThan(0.25); // 준비 시작의 비프는 짧다
  });

  it('틱은 1초 안에 세 번 셀 수 있게 짧고, 축하 소리는 2~3초다', () => {
    expect(SYNTH.tick(sr).length / sr).toBeLessThan(0.2);
    const finishSec = SYNTH.finish(sr).length / sr;
    expect(finishSec).toBeGreaterThanOrEqual(2);
    expect(finishSec * 1000).toBeLessThanOrEqual(FINISH_CUE_MS);
  });
});
