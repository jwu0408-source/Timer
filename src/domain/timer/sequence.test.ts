import { describe, expect, it } from 'vitest';
import { buildSequence, listSteps, totalDurationSec } from './sequence';
import { bikeAndBag, iv, makeTimer } from './testing';

describe('진행 순서 (5.1)', () => {
  it('AC-10: 준비 10초, 운동 1분, 휴식 30초, 2라운드 1세트의 전체 시간은 3분 10초', () => {
    const timer = makeTimer({ round_count: 2 }, 'ROUND');
    expect(totalDurationSec(timer)).toBe(190);
    expect(buildSequence(timer).total_ms).toBe(190_000);
  });

  it('AC-01: 바이크, 휴식, 샌드백이 그 순서대로 진행된다', () => {
    const steps = [...listSteps(buildSequence(bikeAndBag()))];
    expect(steps.map((s) => [s.kind, s.name, s.duration_sec])).toEqual([
      ['PREPARE', '준비', 10],
      ['INTERVAL', '바이크', 60],
      ['INTERVAL', '휴식', 30],
      ['INTERVAL', '샌드백', 30],
    ]);
    // 준비 알림, 다음 구간 종류에 맞는 알림, 마지막은 종료
    expect(steps.map((s) => s.end_cues)).toEqual([['PREPARE'], ['REST'], ['WORK'], ['FINISH']]);
  });

  it('AC-02: 8라운드 3세트이면 24라운드를 진행하고 쿨다운은 1세트와 2세트 뒤에만 들어간다', () => {
    const timer = makeTimer({ set_count: 3, cooldown_enabled: true }, 'TABATA');
    const seq = buildSequence(timer);
    const steps = [...listSteps(seq)];

    const intervals = steps.filter((s) => s.kind === 'INTERVAL');
    expect(intervals).toHaveLength(24 * 2);
    expect(new Set(intervals.map((s) => `${s.set}-${s.round}`)).size).toBe(24);

    const cooldowns = steps.filter((s) => s.kind === 'COOLDOWN');
    expect(cooldowns.map((s) => s.set)).toEqual([1, 2]);
    expect(steps.at(-1)!.kind).toBe('INTERVAL');
    expect(steps.at(-1)!.end_cues).toEqual(['FINISH']);

    // 쿨다운 바로 앞은 세트의 마지막 구간이고 세트 종료 알림이 울린다
    for (const c of cooldowns) {
      const before = steps[c.index - 1];
      expect([before.round, before.interval_no]).toEqual([8, 2]);
      expect(before.end_cues).toEqual(['SET_END']);
      expect(c.end_cues).toEqual(['WORK']);
    }
    // 준비 10 + (20+10)×24 + 쿨다운 30×2
    expect(totalDurationSec(timer)).toBe(790);
    expect(seq.total_ms).toBe(790_000);
  });

  it('라운드의 마지막 구간이고 남은 라운드가 있으면 라운드 알림', () => {
    const steps = [...listSteps(buildSequence(makeTimer({ round_count: 2 }, 'ROUND')))];
    expect(steps.map((s) => s.end_cues)).toEqual([
      ['PREPARE'],
      ['REST'],
      ['ROUND', 'WORK'],
      ['REST'],
      ['FINISH'],
    ]);
  });

  it('쿨다운은 사이클 사이에도 들어가고 운동 전체의 맨 마지막에만 없다', () => {
    const timer = makeTimer(
      { set_count: 2, cycle_count: 2, cooldown_enabled: true, prepare_enabled: false },
      'ROUND',
    );
    const steps = [...listSteps(buildSequence(timer))];
    expect(steps.map((s) => (s.kind === 'COOLDOWN' ? 'C' : `${s.cycle}.${s.set}`))).toEqual([
      '1.1', '1.1', 'C',
      '1.2', '1.2', 'C',
      '2.1', '2.1', 'C',
      '2.2', '2.2',
    ]);
    // 사이클의 마지막 세트에서는 세트 종료 뒤에 사이클 알림이 이어진다
    expect(steps[4].end_cues).toEqual(['SET_END', 'CYCLE']);
    expect(steps[1].end_cues).toEqual(['SET_END']);
    expect(totalDurationSec(timer)).toBe(90 * 4 + 30 * 3);
  });

  it('쿨다운이 꺼져 있으면 세트가 끝난 뒤 바로 다음 세트 첫 구간으로 간다', () => {
    const timer = makeTimer({ set_count: 2, prepare_enabled: false }, 'ROUND');
    const steps = [...listSteps(buildSequence(timer))];
    expect(steps.map((s) => s.kind)).toEqual(['INTERVAL', 'INTERVAL', 'INTERVAL', 'INTERVAL']);
    expect(steps[1].end_cues).toEqual(['SET_END']);
    expect(totalDurationSec(timer)).toBe(180);
  });

  it('세트가 하나뿐이면 쿨다운을 켜도 들어가지 않는다', () => {
    const timer = makeTimer({ cooldown_enabled: true }, 'ROUND');
    expect([...listSteps(buildSequence(timer))].some((s) => s.kind === 'COOLDOWN')).toBe(false);
    expect(totalDurationSec(timer)).toBe(100);
  });

  it('준비를 끄면 첫 구간부터 시작하고 준비 시간을 더하지 않는다', () => {
    const seq = buildSequence(bikeAndBag({ prepare_enabled: false }));
    expect(seq.stepAt(0).name).toBe('바이크');
    expect(seq.total_ms).toBe(120_000);
  });

  it('단계들이 빈틈없이 이어지고 합이 전체 시간과 같다', () => {
    const timer = makeTimer({
      intervals: [iv('a', 'WORK', 7), iv('b', 'REST', 3), iv('c', 'WORK', 11)],
      round_count: 3,
      set_count: 2,
      cycle_count: 2,
      cooldown_enabled: true,
      cooldown_sec: 13,
    });
    const seq = buildSequence(timer);
    let at = 0;
    for (const s of listSteps(seq)) {
      expect(s.start_ms).toBe(at);
      expect(s.end_ms - s.start_ms).toBe(s.duration_sec * 1000);
      // 시작 지점은 그 단계에, 끝 지점은 다음 단계에 속한다
      expect(seq.indexAt(s.start_ms)).toBe(s.index);
      expect(seq.indexAt(s.end_ms - 1)).toBe(s.index);
      at = s.end_ms;
    }
    expect(at).toBe(seq.total_ms);
    expect(seq.total_ms).toBe(totalDurationSec(timer) * 1000);
    expect(seq.indexAt(seq.total_ms)).toBe(seq.step_count - 1);
  });

  it('99라운드 99세트 99사이클도 바로 계산된다', () => {
    const timer = makeTimer(
      { round_count: 99, set_count: 99, cycle_count: 99, cooldown_enabled: true },
      'ROUND',
    );
    const seq = buildSequence(timer);
    const last = seq.stepAt(seq.step_count - 1);
    expect([last.cycle, last.set, last.round]).toEqual([99, 99, 99]);
    expect(last.end_ms).toBe(seq.total_ms);
    expect(seq.indexAt(seq.total_ms - 1)).toBe(seq.step_count - 1);
  });
});
