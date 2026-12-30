import { describe, expect, it } from 'vitest';
import { TICKTOCK_INTERVAL_MS, tickTockBeat } from './ticktock';

describe('째깍 소리', () => {
  it('간격은 값 하나로 정한다 (기본 0.5초)', () => {
    expect(TICKTOCK_INTERVAL_MS).toBe(500);
  });

  it('초 숫자가 바뀌는 순간에 틱, 0.5초 뒤에 톡', () => {
    expect(tickTockBeat(60, 0)).toMatchObject({ n: 0, kind: 'tick', late_ms: 0 });
    expect(tickTockBeat(60, 499)).toMatchObject({ n: 0, kind: 'tick', late_ms: 499 });
    expect(tickTockBeat(60, 500)).toMatchObject({ n: 1, kind: 'tock', late_ms: 0 });
    expect(tickTockBeat(60, 1000)).toMatchObject({ n: 2, kind: 'tick' });
    expect(tickTockBeat(60, 1516)).toMatchObject({ n: 3, kind: 'tock', late_ms: 16 });
  });

  it('1초에 틱톡이 한 번씩 난다', () => {
    const kinds: string[] = [];
    let last = -1;
    for (let ms = 0; ms < 5000; ms += 10) {
      const b = tickTockBeat(60, ms);
      if (b && b.n !== last) {
        last = b.n;
        kinds.push(b.kind);
      }
    }
    expect(kinds.join(' ')).toBe('tick tock tick tock tick tock tick tock tick tock');
  });

  it('각 단계의 마지막 3초에는 내지 않는다', () => {
    // 10초 단계: 남은 시간 4초(6.0초 지남)의 틱과 3.5초(6.5초 지남)의 톡이 마지막이다.
    expect(tickTockBeat(10, 6000)).toMatchObject({ kind: 'tick' });
    expect(tickTockBeat(10, 6500)).toMatchObject({ kind: 'tock' });
    expect(tickTockBeat(10, 6999)).toMatchObject({ kind: 'tock' });
    expect(tickTockBeat(10, 7000)).toBeNull(); // 여기서부터 "삼, 이, 일"
    expect(tickTockBeat(10, 9500)).toBeNull();
    // 3초 이하의 단계는 한 번도 내지 않는다.
    expect(tickTockBeat(3, 0)).toBeNull();
    expect(tickTockBeat(2, 500)).toBeNull();
    // 4초 단계는 처음 1초 동안만 낸다.
    expect(tickTockBeat(4, 0)).toMatchObject({ kind: 'tick' });
    expect(tickTockBeat(4, 500)).toMatchObject({ kind: 'tock' });
    expect(tickTockBeat(4, 1000)).toBeNull();
  });

  it('간격을 바꾸면 그 간격으로 번갈아 낸다', () => {
    expect(tickTockBeat(60, 1000, 1000)).toMatchObject({ n: 1, kind: 'tock' });
    expect(tickTockBeat(60, 2000, 1000)).toMatchObject({ n: 2, kind: 'tick' });
  });
});
