import { describe, expect, it } from 'vitest';
import {
  addInterval,
  cooldownApplies,
  normalizeDraft,
  removeInterval,
  reorderIntervals,
  setCooldown,
  setSoundOptions,
  setPrepare,
  setRepeat,
  setWorkRest,
  updateInterval,
} from './edit';
import { totalDurationSec } from './sequence';
import { bikeAndBag, makeTimer } from './testing';
import { validateTimer } from './validate';

describe('타이머 편집 커맨드', () => {
  it('AddInterval은 마지막 구간의 반대 종류를 목록 끝에 넣는다', () => {
    const t = addInterval(bikeAndBag()); // 마지막이 운동(샌드백)
    expect(t.intervals).toHaveLength(4);
    expect(t.intervals[3]).toMatchObject({ name: '휴식', type: 'REST', duration_sec: 30 });
    expect(addInterval(t).intervals[4]).toMatchObject({ name: '운동', type: 'WORK', duration_sec: 60 });
  });

  it('타바타와 라운드는 구간을 추가, 삭제, 순서 변경할 수 없다', () => {
    const t = makeTimer({}, 'TABATA');
    expect(addInterval(t)).toBe(t);
    expect(removeInterval(t, t.intervals[0].id)).toBe(t);
    expect(reorderIntervals(t, 0, 1)).toBe(t);
  });

  it('SetWorkRest는 운동과 휴식 시간을 바꾼다', () => {
    const t = setWorkRest(makeTimer({}, 'ROUND'), { work_sec: 180 });
    expect(t.intervals.map((iv) => iv.duration_sec)).toEqual([180, 30]);
    expect(setWorkRest(t, { rest_sec: 60 }).intervals.map((iv) => iv.duration_sec)).toEqual([180, 60]);
  });

  it('ReorderIntervals는 구간을 옮긴다', () => {
    const t = reorderIntervals(bikeAndBag(), 2, 0);
    expect(t.intervals.map((iv) => iv.name)).toEqual(['샌드백', '바이크', '휴식']);
    const same = bikeAndBag();
    expect(reorderIntervals(same, 0, 5)).toBe(same);
  });

  it('RemoveInterval은 마지막 1개를 지우지 않는다', () => {
    let t = bikeAndBag();
    t = removeInterval(t, t.intervals[0].id);
    t = removeInterval(t, t.intervals[0].id);
    expect(t.intervals.map((iv) => iv.name)).toEqual(['샌드백']);
    expect(removeInterval(t, t.intervals[0].id)).toBe(t);
  });

  it('UpdateInterval은 기본 이름일 때만 종류에 맞춰 이름을 바꾼다', () => {
    const t = bikeAndBag();
    const rest = t.intervals[1]; // 이름이 "휴식"
    expect(updateInterval(t, rest.id, { type: 'WORK' }).intervals[1].name).toBe('운동');
    const bike = t.intervals[0];
    expect(updateInterval(t, bike.id, { type: 'REST' }).intervals[0]).toMatchObject({
      name: '바이크',
      type: 'REST',
    });
    expect(updateInterval(t, bike.id, { duration_sec: 90 }).intervals[0].duration_sec).toBe(90);
  });

  it('값을 바꾸면 전체 시간이 다시 계산된다', () => {
    let t = bikeAndBag(); // 준비 10 + 120
    expect(totalDurationSec(t)).toBe(130);
    t = setRepeat(t, { round_count: 8, set_count: 3 });
    t = setCooldown(t, { enabled: true, sec: 60 });
    expect(totalDurationSec(t)).toBe(10 + 120 * 24 + 60 * 2); // 50:10
    expect(totalDurationSec(setPrepare(t, { enabled: false }))).toBe(120 * 24 + 60 * 2);
  });

  it('쿨다운은 세트 수나 사이클 수가 2 이상일 때만 넣을 자리가 있다', () => {
    expect(cooldownApplies({ set_count: 1, cycle_count: 1 })).toBe(false);
    expect(cooldownApplies({ set_count: 2, cycle_count: 1 })).toBe(true);
    expect(cooldownApplies({ set_count: 1, cycle_count: 2 })).toBe(true);
  });

  it('SoundOptionChanged는 알림음과 목소리를 함께 담는다', () => {
    const t = setSoundOptions(bikeAndBag(), { REST: 'whistle' }, 'male');
    expect(t).toMatchObject({ sound_options: { REST: 'whistle' }, voice: 'male' });
    // 목소리를 주지 않으면 그대로 둔다.
    expect(setSoundOptions(t, {}).voice).toBe('male');
    // 째깍 소리도 함께 담는다. 기본은 켜짐이다.
    expect(t.ticktock).toBe(true);
    expect(setSoundOptions(t, {}, 'male', false).ticktock).toBe(false);
  });

  it('normalizeDraft는 보이지 않는 시간만 기본값으로 되돌린다', () => {
    const hidden = makeTimer({ prepare_enabled: false, prepare_sec: 0, cooldown_sec: 0 });
    const fixed = normalizeDraft(hidden);
    expect(fixed).toMatchObject({ prepare_sec: 10, cooldown_sec: 30 });
    expect(validateTimer(fixed)).toEqual([]);

    // 켜져 있고 화면에 보이는 값은 그대로 두어 오류로 알려 준다.
    const visible = makeTimer({ prepare_sec: 0, set_count: 2, cooldown_enabled: true, cooldown_sec: 0 });
    expect(normalizeDraft(visible)).toBe(visible);
    expect(validateTimer(visible).map((e) => e.field)).toEqual(['prepare_sec', 'cooldown_sec']);
  });
});
