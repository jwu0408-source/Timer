import { describe, expect, it } from 'vitest';
import { bikeAndBag, makeTimer } from '../domain/timer/testing';
import { formatClock, timerSummary, timerTotalClock, withObjectParticle } from './format';

describe('화면 글자', () => {
  it('분:초로 보여 준다', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(30)).toBe('00:30');
    expect(formatClock(3010)).toBe('50:10');
    expect(formatClock(5999)).toBe('99:59');
    expect(formatClock(6000)).toBe('1:40:00');
    expect(formatClock(6070)).toBe('1:41:10');
    expect(formatClock(7200)).toBe('2:00:00');
    expect(formatClock(60000)).toBe('16:40:00');
    // 가장 큰 설정에 가까운 값도 한 줄로 나온다.
    expect(formatClock(5999 * 99 * 99 * 99)).toBe('1616895:28:21');
  });

  it('받침에 맞춰 을/를을 붙인다', () => {
    expect(withObjectParticle('바이크와 샌드백')).toBe('바이크와 샌드백을');
    expect(withObjectParticle('타바타')).toBe('타바타를');
    expect(withObjectParticle('50:10')).toBe('50:10을');
    expect(withObjectParticle('03:12')).toBe('03:12를');
  });

  it('목록의 구성 요약과 전체 시간', () => {
    const t = bikeAndBag({ round_count: 8, set_count: 3, cooldown_enabled: true, cooldown_sec: 60 });
    expect(timerSummary(t)).toBe('3구간 · 8라운드 · 3세트');
    expect(timerTotalClock(t)).toBe('50:10');
    expect(timerSummary(makeTimer({ cycle_count: 2 }, 'TABATA'))).toBe('8라운드 · 1세트 · 2사이클');
    expect(timerTotalClock(makeTimer({}, 'TABATA'))).toBe('04:10');
  });
});
