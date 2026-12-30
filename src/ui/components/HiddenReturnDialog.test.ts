import { describe, expect, it } from 'vitest';
import { awayText } from './HiddenReturnDialog';

describe('돌아옴 선택 팝업의 시간 문구', () => {
  it('초와 분을 자연스럽게 읽히는 말로 바꾼다', () => {
    expect(awayText(10_000)).toBe('10초가');
    expect(awayText(80_000)).toBe('1분 20초가');
    expect(awayText(120_000)).toBe('2분이');
    expect(awayText(3_400)).toBe('3초가');
  });
});
