import { describe, expect, it } from 'vitest';
import { draftTimer, sortTimersForList } from './defaults';
import { totalDurationSec } from './sequence';
import { iv, makeTimer } from './testing';
import { validateTimer } from './validate';

const codes = (t: Parameters<typeof validateTimer>[0]) =>
  validateTimer(t).map((e) => [e.code, e.field]);

describe('새 타이머의 기본값 (6장)', () => {
  it('타바타: 운동 20초, 휴식 10초, 8라운드', () => {
    const t = draftTimer('TABATA');
    expect(t.name).toBe('타바타');
    expect(t.intervals.map((i) => [i.name, i.type, i.duration_sec])).toEqual([
      ['운동', 'WORK', 20],
      ['휴식', 'REST', 10],
    ]);
    expect([t.round_count, t.set_count, t.cycle_count]).toEqual([8, 1, 1]);
    expect([t.prepare_enabled, t.prepare_sec, t.cooldown_enabled, t.cooldown_sec]).toEqual([
      true, 10, false, 30,
    ]);
    expect(totalDurationSec(t)).toBe(250);
  });

  it('라운드와 커스텀: 운동 1분, 휴식 30초, 1라운드', () => {
    for (const type of ['ROUND', 'CUSTOM'] as const) {
      const t = draftTimer(type);
      expect(t.intervals.map((i) => i.duration_sec)).toEqual([60, 30]);
      expect(t.round_count).toBe(1);
      expect(t.last_used_at).toBeNull();
      expect(validateTimer(t)).toEqual([]);
    }
    expect(draftTimer('ROUND').name).toBe('라운드');
    expect(draftTimer('CUSTOM').name).toBe('커스텀');
  });
});

describe('값 검사 (6장, 7.3)', () => {
  it('이름이 비어 있으면 "이름을 입력해 주세요"', () => {
    const errors = validateTimer(makeTimer({ name: '  ' }));
    expect(errors).toEqual([
      { code: 'NAME_REQUIRED', field: 'name', message: '이름을 입력해 주세요' },
    ]);
  });

  it('이름은 20자까지', () => {
    expect(validateTimer(makeTimer({ name: '가'.repeat(20) }))).toEqual([]);
    expect(codes(makeTimer({ name: '가'.repeat(21) }))).toEqual([['NAME_TOO_LONG', 'name']]);
  });

  it('AC-09: 0초 구간은 저장할 수 없고, 시간은 1초부터 99분 59초까지', () => {
    const zero = validateTimer(makeTimer({ intervals: [iv('운동', 'WORK', 0)] }));
    expect(zero).toEqual([
      {
        code: 'DURATION_RANGE',
        field: 'intervals.0.duration_sec',
        message: '시간은 1초부터 99분 59초까지 넣을 수 있습니다',
      },
    ]);
    expect(validateTimer(makeTimer({ intervals: [iv('운동', 'WORK', 5999)] }))).toEqual([]);
    expect(codes(makeTimer({ intervals: [iv('운동', 'WORK', 6000)] }))).toHaveLength(1);
    expect(codes(makeTimer({ prepare_sec: 0 }))).toEqual([['DURATION_RANGE', 'prepare_sec']]);
    expect(codes(makeTimer({ cooldown_sec: 6000 }))).toEqual([['DURATION_RANGE', 'cooldown_sec']]);
  });

  it('반복은 1회부터 99회까지', () => {
    expect(validateTimer(makeTimer({ round_count: 99, set_count: 99, cycle_count: 99 }))).toEqual([]);
    const errors = validateTimer(makeTimer({ round_count: 0, set_count: 100, cycle_count: 1.5 }));
    expect(errors.map((e) => e.field)).toEqual(['round_count', 'set_count', 'cycle_count']);
    expect(errors[0].message).toBe('반복은 1회부터 99회까지 넣을 수 있습니다');
  });

  it('구간이 하나는 있어야 하고 구간 이름이 있어야 한다', () => {
    expect(validateTimer(makeTimer({ intervals: [] }))[0].message).toBe('구간이 하나는 있어야 합니다');
    const noName = validateTimer(makeTimer({ intervals: [iv('', 'WORK', 10)] }));
    expect(noName[0].message).toBe('구간 이름을 입력해 주세요');
    expect(validateTimer(makeTimer({ intervals: [iv('운동', 'WORK', 10)] }))).toEqual([]);
  });

  it('타바타와 라운드는 운동 1개와 휴식 1개로 고정이다', () => {
    const three = [iv('a', 'WORK', 10), iv('b', 'REST', 10), iv('c', 'WORK', 10)];
    expect(codes(makeTimer({ intervals: three }, 'TABATA'))).toEqual([
      ['FIXED_INTERVALS', 'intervals'],
    ]);
    const swapped = [iv('a', 'REST', 10), iv('b', 'WORK', 10)];
    expect(codes(makeTimer({ intervals: swapped }, 'ROUND'))).toEqual([
      ['FIXED_INTERVALS', 'intervals'],
    ]);
    expect(validateTimer(makeTimer({ intervals: three }, 'CUSTOM'))).toEqual([]);
  });
});

describe('목록 정렬 (6장)', () => {
  it('최근에 쓴 순서이고, 한 번도 안 쓴 타이머는 만든 시각을 쓴다', () => {
    const a = makeTimer({ name: 'a', created_at: '2026-12-01T00:00:00.000Z', last_used_at: '2026-12-20T00:00:00.000Z' });
    const b = makeTimer({ name: 'b', created_at: '2026-12-10T00:00:00.000Z' });
    const c = makeTimer({ name: 'c', created_at: '2026-12-25T00:00:00.000Z' });
    const d = makeTimer({ name: 'd', created_at: '2026-11-01T00:00:00.000Z', last_used_at: '2026-12-30T00:00:00.000Z' });
    expect(sortTimersForList([a, b, c, d]).map((t) => t.name)).toEqual(['d', 'c', 'a', 'b']);
  });
});
