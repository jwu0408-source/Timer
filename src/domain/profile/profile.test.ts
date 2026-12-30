import { describe, expect, it } from 'vitest';
import { changeSoundOption, sanitizeSoundOptions, soundFor, soundName } from '../sound/sounds';
import { defaultProfile, profileTitle, validateProfileName } from './profile';

describe('프로필 (FR-25)', () => {
  it('처음에는 이름이 비어 있고 아직 묻지 않은 상태다', () => {
    expect(defaultProfile()).toMatchObject({ id: 1, name: '', name_prompted: false });
  });

  it('제목은 "[이름]의 타이머", 이름이 비어 있으면 "나의 타이머"', () => {
    expect(profileTitle({ name: '영찬' })).toBe('영찬의 타이머');
    expect(profileTitle({ name: '' })).toBe('나의 타이머');
  });

  it('이름은 10자까지', () => {
    expect(validateProfileName('')).toBeNull();
    expect(validateProfileName('가'.repeat(10))).toBeNull();
    expect(validateProfileName('가'.repeat(11))).toBe('이름은 10자까지 넣을 수 있습니다');
  });
});

describe('알림음 설정 (5.4, 6장)', () => {
  it('바꾼 것만 담고, 기본 알림을 고르면 그 줄을 지운다', () => {
    let options = changeSoundOption({}, 'REST', 'bell');
    expect(options).toEqual({ REST: 'bell' });
    expect(soundFor(options, 'REST')).toBe('bell');
    expect(soundFor(options, 'WORK')).toBeNull();
    expect(soundName(options, 'REST')).toBe('벨');
    expect(soundName(options, 'WORK')).toBe('기본 알림');
    options = changeSoundOption(options, 'REST', null);
    expect(options).toEqual({});
  });

  it('앱에서 빠진 사운드 id는 기본 알림으로 돌아간다', () => {
    expect(sanitizeSoundOptions({ REST: 'bell', WORK: 'gong', ROUND: 'whistle' })).toEqual({
      REST: 'bell',
      ROUND: 'whistle',
    });
    expect(sanitizeSoundOptions(undefined)).toEqual({});
  });
});
