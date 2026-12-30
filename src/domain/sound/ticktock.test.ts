import { describe, expect, it } from 'vitest';
import { TICKTOCK, tickTockBeat, tickTockInterval, type TickTockBeat } from './ticktock';

const calm = (duration_sec: number) => ({ kind: 'INTERVAL', interval_type: 'REST', duration_sec }) as const;
const work = (duration_sec: number) => ({ kind: 'INTERVAL', interval_type: 'WORK', duration_sec }) as const;
const prepare = { kind: 'PREPARE', interval_type: null, duration_sec: 10 } as const;
const cooldown = { kind: 'COOLDOWN', interval_type: null, duration_sec: 30 } as const;

/** from부터 to까지 지나가며 새로 울리는 박자를 모은다 */
function beats(step: Parameters<typeof tickTockBeat>[0], from: number, to: number): TickTockBeat[] {
  const out: TickTockBeat[] = [];
  let last = -1;
  for (let ms = from; ms < to; ms += 5) {
    const b = tickTockBeat(step, ms);
    if (b && b.n !== last) {
      last = b.n;
      out.push(b);
    }
  }
  return out;
}

describe('째깍 소리: 준비, 휴식, 쿨다운 (차분한 틱톡)', () => {
  it('0.5초 간격으로, 초 숫자가 바뀌는 순간에 틱, 0.5초 뒤에 톡', () => {
    expect(TICKTOCK.calm.interval_ms).toBe(500);
    for (const step of [calm(60), prepare, cooldown]) {
      expect(tickTockInterval(step)).toBe(500);
      expect(tickTockBeat(step, 0)).toMatchObject({ n: 0, at_ms: 0, clip: 'clock_tick', pitch: 1, on_second: true });
      expect(tickTockBeat(step, 499)).toMatchObject({ n: 0, clip: 'clock_tick' });
      expect(tickTockBeat(step, 500)).toMatchObject({ n: 1, at_ms: 500, clip: 'clock_tock', on_second: false });
      expect(tickTockBeat(step, 1000)).toMatchObject({ n: 2, clip: 'clock_tick' });
    }
    expect(beats(calm(60), 0, 3000).map((b) => b.clip.replace('clock_', '')).join(' ')).toBe(
      'tick tock tick tock tick tock',
    );
  });

  it('톡은 틱보다 작고, 둘 다 음성(0.9)보다 확실히 작다', () => {
    const [tick, tock] = beats(calm(60), 0, 1000);
    expect(tick.level).toBe(0.22);
    expect(tock.level).toBe(0.16);
    expect(TICKTOCK.calm.tock.hz).toBeLessThan(TICKTOCK.calm.tick.hz);
  });

  it('끝이 가까워져도 음높이와 크기가 그대로다', () => {
    const all = beats(calm(20), 0, 20000);
    expect(new Set(all.map((b) => b.pitch))).toEqual(new Set([1]));
    expect(new Set(all.map((b) => b.level))).toEqual(new Set([0.22, 0.16]));
  });
});

describe('째깍 소리: 운동 구간 (급박하게)', () => {
  it('0.25초 간격으로 1초에 네 번, 짧고 날카로운 소리', () => {
    expect(tickTockInterval(work(60))).toBe(250);
    const first = beats(work(60), 0, 2000);
    expect(first.map((b) => b.at_ms)).toEqual([0, 250, 500, 750, 1000, 1250, 1500, 1750]);
    expect(new Set(first.map((b) => b.clip))).toEqual(new Set(['clock_sharp']));
    expect(TICKTOCK.work.hz).toBeGreaterThan(TICKTOCK.calm.tick.hz);
  });

  it('초 숫자가 바뀌는 순간의 소리는 조금 더 강하다', () => {
    const first = beats(work(60), 0, 2000);
    expect(first.map((b) => b.on_second)).toEqual([true, false, false, false, true, false, false, false]);
    expect(first.map((b) => b.level)).toEqual([0.32, 0.2, 0.2, 0.2, 0.32, 0.2, 0.2, 0.2]);
  });

  it('마지막 10초부터 간격은 그대로 두고 음높이와 크기가 조금씩 올라간다', () => {
    const step = work(60);
    // 남은 시간이 10초보다 길 때는 그대로다.
    expect(beats(step, 0, 50000).every((b) => b.pitch === 1)).toBe(true);
    expect(tickTockBeat(step, 50000)).toMatchObject({ pitch: 1, level: 0.32 }); // 남은 10초: 여기서 시작

    const ramp = beats(step, 50000, 57000); // 남은 10초 ~ 3초
    expect(ramp.map((b) => b.at_ms).every((at, i) => at === 50000 + i * 250)).toBe(true); // 간격은 그대로
    expect(ramp).toHaveLength(28);
    for (let i = 1; i < ramp.length; i++) expect(ramp[i].pitch).toBeGreaterThan(ramp[i - 1].pitch);
    // 같은 종류의 박자끼리 보면 크기도 계속 커진다.
    const strong = ramp.filter((b) => b.on_second).map((b) => b.level);
    const weak = ramp.filter((b) => !b.on_second).map((b) => b.level);
    for (const levels of [strong, weak]) {
      for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeGreaterThan(levels[i - 1]);
    }
    // 가장 급할 때도 음성(0.9)보다는 작다.
    const last = ramp[ramp.length - 1];
    expect(last.pitch).toBeGreaterThan(1.4);
    expect(last.pitch).toBeLessThan(TICKTOCK.work.ramp_pitch);
    expect(Math.max(...ramp.map((b) => b.level))).toBeLessThan(0.6);
  });

  it('10초보다 짧은 운동 구간은 처음부터 급한 상태로 시작한다', () => {
    expect(tickTockBeat(work(6), 0)!.pitch).toBeGreaterThan(1.2);
  });
});

describe('째깍 소리: 마지막 3초', () => {
  it('어느 단계든 마지막 3초에는 내지 않는다 (숫자 음성만 나온다)', () => {
    for (const step of [calm(10), work(10)]) {
      expect(tickTockBeat(step, 6750)).not.toBeNull();
      expect(tickTockBeat(step, 6999)).not.toBeNull();
      expect(tickTockBeat(step, 7000)).toBeNull(); // 여기서부터 "삼, 이, 일"
      expect(tickTockBeat(step, 9500)).toBeNull();
    }
    // 마지막 박자: 차분한 쪽은 남은 3.5초의 톡, 운동은 남은 3.25초의 소리다.
    expect(tickTockBeat(calm(10), 6999)).toMatchObject({ at_ms: 6500, clip: 'clock_tock' });
    expect(tickTockBeat(work(10), 6999)).toMatchObject({ at_ms: 6750 });
    // 3초 이하의 단계는 한 번도 내지 않는다.
    expect(tickTockBeat(calm(3), 0)).toBeNull();
    expect(tickTockBeat(work(2), 250)).toBeNull();
  });
});
