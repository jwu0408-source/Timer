import { describe, expect, it } from 'vitest';
import { buildSequence, listSteps } from '../timer/sequence';
import { bikeAndBag, makeTimer } from '../timer/testing';
import { completionClips, countdownClip, previewClips, startClips, VOICE_PREVIEW } from './cues';
import { changeSoundOption, changedSoundCount, roundSound, soundCueTypesFor, soundName, voiceOf } from './sounds';
import type { SoundOptions, TimerType } from '../timer/types';

/** 알림음 설정만 다른 타이머 */
const T = (sound_options: SoundOptions = {}, type: TimerType = 'CUSTOM') => ({ type, sound_options });

describe('알림 계획', () => {
  it('AC-07: 기본 알림은 3, 2, 1을 말하고 다음 상태를 알린다', () => {
    const steps = [...listSteps(buildSequence(bikeAndBag()))]; // 준비, 바이크, 휴식, 샌드백
    const said = steps.map((s) => [
      ...[3, 2, 1].map((n) => countdownClip(s, T(), n)),
      ...completionClips(s, T()),
    ]);
    expect(said).toEqual([
      ['v3', 'v2', 'v1', 'v_start'], // 준비가 끝날 때: "3, 2, 1 시작"
      ['v3', 'v2', 'v1', 'v_rest'], // 바이크 다음은 휴식
      ['v3', 'v2', 'v1', 'v_start'], // 휴식 다음은 운동(샌드백)
      ['v3', 'v2', 'v1', 'finish'], // 마지막 구간: 축하 알림 한 번
    ]);
  });

  it('효과음을 고른 알림은 틱 3번 뒤에 그 효과음을 낸다', () => {
    const steps = [...listSteps(buildSequence(bikeAndBag()))];
    const options = T({ REST: 'whistle' });
    const bike = steps[1]; // 끝나면 휴식 알림
    expect([3, 2, 1].map((n) => countdownClip(bike, options, n))).toEqual(['tick', 'tick', 'tick']);
    expect(completionClips(bike, options)).toEqual(['whistle']);
    // 다른 알림은 그대로 음성이다.
    const rest = steps[2];
    expect(countdownClip(rest, options, 3)).toBe('v3');
    expect(completionClips(rest, options)).toEqual(['v_start']);
  });

  it('FR-16: 바꾼 알림음은 그 타이머의 설정에서만 나온다', () => {
    const step = [...listSteps(buildSequence(bikeAndBag()))][1];
    expect(completionClips(step, T({ REST: 'bell' }))).toEqual(['bell']);
    expect(completionClips(step, T())).toEqual(['v_rest']);
  });

  it('라운드, 세트, 사이클이 끝날 때', () => {
    const t = makeTimer({ prepare_enabled: false, round_count: 2, set_count: 2, cycle_count: 2 }, 'TABATA');
    const ends = [...listSteps(buildSequence(t))]
      .filter((s) => s.interval_no === 2) // 라운드의 마지막 구간(휴식)
      .map((s) => completionClips(s, T({}, 'TABATA')).join('+'));
    expect(ends).toEqual([
      'v_start', // 타바타: 라운드 알림음 없이 시작할 구간의 알림만
      'v_set_end', // 1사이클 1세트 끝
      'v_start', // 타바타: 라운드 알림음 없이 시작할 구간의 알림만
      'v_set_end+v_cycle_end', // 1사이클의 마지막 세트: 세트 종료 뒤에 사이클 알림
      'v_start', // 타바타: 라운드 알림음 없이 시작할 구간의 알림만
      'v_set_end',
      'v_start', // 타바타: 라운드 알림음 없이 시작할 구간의 알림만
      'finish', // 운동 전체의 끝
    ]);
    // 사이클 알림음만 바꾸면 세트 종료는 음성으로 세고, 사이클 자리에 효과음이 난다.
    const cycleEnd = [...listSteps(buildSequence(t))].filter((s) => s.interval_no === 2)[3];
    expect(completionClips(cycleEnd, T({ CYCLE: 'buzzer' }, 'TABATA'))).toEqual(['v_set_end', 'buzzer']);
    expect(countdownClip(cycleEnd, T({ CYCLE: 'buzzer' }, 'TABATA'), 2)).toBe('v2');
    // 타바타와 라운드 타이머는 예전에 저장된 라운드 알림음이 있어도 내지 않는다.
    const roundEnd = [...listSteps(buildSequence(t))].filter((s) => s.interval_no === 2)[0];
    for (const type of ['TABATA', 'ROUND'] as const) {
      expect([3, 2, 1].map((n) => countdownClip(roundEnd, T({ ROUND: 'buzzer' }, type), n))).toEqual(['v3', 'v2', 'v1']);
      expect(completionClips(roundEnd, T({ ROUND: 'buzzer' }, type))).toEqual(['v_start']);
    }
  });

  it('커스텀: 다음 라운드로 넘어갈 때 "삼, 이, 일" 뒤에 라운드 알림음, 이어서 시작할 구간의 알림', () => {
    const t = makeTimer({ ...bikeAndBag(), prepare_enabled: false, round_count: 2, set_count: 2 });
    const steps = [...listSteps(buildSequence(t))]; // 바이크, 휴식, 샌드백 × 2라운드 × 2세트
    const said = (options: SoundOptions) =>
      steps.map((s) =>
        [...[3, 2, 1].map((n) => countdownClip(s, T(options), n)), ...completionClips(s, T(options))].join(' '),
      );
    expect(said({})).toEqual([
      'v3 v2 v1 v_rest', // 라운드 안의 다음 구간: 라운드 알림음 없음
      'v3 v2 v1 v_start',
      'v3 v2 v1 bell v_start', // 다음 라운드: 벨(기본값) 뒤에 "시작"
      'v3 v2 v1 v_rest',
      'v3 v2 v1 v_start',
      'v3 v2 v1 v_set_end', // 세트의 마지막 라운드: "세트 종료"만
      'v3 v2 v1 v_rest',
      'v3 v2 v1 v_start',
      'v3 v2 v1 bell v_start',
      'v3 v2 v1 v_rest',
      'v3 v2 v1 v_start',
      'v3 v2 v1 finish',
    ]);
    // 직접 고른 효과음은 그대로 난다.
    expect(said({ ROUND: 'whistle' })[2]).toBe('v3 v2 v1 whistle v_start');
    // 운동 알림음도 바꿨으면 틱으로 세고, 라운드 알림음 뒤에 그 효과음이 난다.
    expect(said({ WORK: 'beep' })[2]).toBe('tick tick tick bell beep');
    // 새 라운드가 휴식으로 시작하면 "휴식"이 이어진다.
    const restFirst = makeTimer({
      prepare_enabled: false,
      round_count: 2,
      intervals: [...t.intervals].reverse().map((iv, i) => (i === 0 ? { ...iv, type: 'REST' as const } : iv)),
    });
    const lastOfRound = [...listSteps(buildSequence(restFirst))][2];
    expect(completionClips(lastOfRound, T())).toEqual(['bell', 'v_rest']);
  });

  it('"라운드" 알림음: 기본값은 벨, 커스텀에만 보인다', () => {
    expect(roundSound({})).toBe('bell');
    expect(roundSound({ ROUND: 'buzzer' })).toBe('buzzer');
    expect(roundSound({ ROUND: 'gone' })).toBe('bell');
    expect(soundName({}, 'ROUND')).toBe('벨');
    expect(soundCueTypesFor('CUSTOM')).toContain('ROUND');
    expect(soundCueTypesFor('TABATA')).not.toContain('ROUND');
    expect(soundCueTypesFor('ROUND')).not.toContain('ROUND');
    // 벨을 고르면 기본값이라 설정 줄을 지운다.
    expect(changeSoundOption({ ROUND: 'beep' }, 'ROUND', 'bell')).toEqual({});
    expect(changeSoundOption({}, 'ROUND', 'whistle')).toEqual({ ROUND: 'whistle' });
    expect(changedSoundCount('CUSTOM', { ROUND: 'bell', REST: 'beep' })).toBe(1);
    expect(changedSoundCount('CUSTOM', { ROUND: 'beep' })).toBe(1);
    expect(changedSoundCount('TABATA', { ROUND: 'beep' })).toBe(0);
  });

  it('3, 2, 1초 전이 아니면 세지 않는다', () => {
    const step = [...listSteps(buildSequence(bikeAndBag()))][1];
    expect(countdownClip(step, T(), 4)).toBeNull();
    expect(countdownClip(step, T(), 0)).toBeNull();
  });

  it('목소리: 값이 없거나 모르는 값이면 여성', () => {
    expect(voiceOf('male')).toBe('male');
    expect(voiceOf('female')).toBe('female');
    expect(voiceOf(undefined)).toBe('female');
    expect(voiceOf('robot')).toBe('female');
    expect(makeTimer().voice).toBe('female'); // 새 타이머의 기본값
    expect(VOICE_PREVIEW).toEqual(['v3', 'v2', 'v1', 'v_start']); // "삼, 이, 일, 시작"
  });

  it('준비가 시작될 때: "삐이-" 뒤에 "준비". 끝날 때는 그대로 "삼, 이, 일, 시작"', () => {
    expect(startClips(makeTimer({ prepare_enabled: true }))).toEqual(['start_beep', 'v_prepare']);
    expect(startClips(makeTimer({ prepare_enabled: false }))).toEqual([]);
    const prepare = [...listSteps(buildSequence(bikeAndBag()))][0];
    expect([3, 2, 1].map((n) => countdownClip(prepare, T(), n))).toEqual(['v3', 'v2', 'v1']);
    expect(completionClips(prepare, T())).toEqual(['v_start']);
  });

  it('미리 듣기', () => {
    expect(previewClips('WORK', null)).toEqual(['v3', 'v2', 'v1', 'v_start']);
    expect(previewClips('CYCLE', null)).toEqual(['v_cycle_end']);
    expect(previewClips('ROUND', null)).toEqual(['bell']);
    expect(previewClips('ROUND', 'buzzer')).toEqual(['buzzer']);
    expect(previewClips('REST', 'whistle')).toEqual(['whistle']);
  });
});
