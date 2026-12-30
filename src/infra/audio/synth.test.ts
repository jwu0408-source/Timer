import { describe, expect, it } from 'vitest';
import { FINISH_CUE_MS } from '../../domain/sound/cues';
import { SYNTH } from './synth';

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

  it('틱은 1초 안에 세 번 셀 수 있게 짧고, 축하 소리는 2~3초다', () => {
    expect(SYNTH.tick(sr).length / sr).toBeLessThan(0.2);
    const finishSec = SYNTH.finish(sr).length / sr;
    expect(finishSec).toBeGreaterThanOrEqual(2);
    expect(finishSec * 1000).toBeLessThanOrEqual(FINISH_CUE_MS);
  });
});
