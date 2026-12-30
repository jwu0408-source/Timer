import { describe, expect, it } from 'vitest';
import { buildSequence, listSteps } from '../timer/sequence';
import { bikeAndBag, makeTimer } from '../timer/testing';
import { completionClips, countdownClip, previewClips, startClips, VOICE_PREVIEW } from './cues';
import { voiceOf } from './sounds';

describe('알림 계획', () => {
  it('AC-07: 기본 알림은 3, 2, 1을 말하고 다음 상태를 알린다', () => {
    const steps = [...listSteps(buildSequence(bikeAndBag()))]; // 준비, 바이크, 휴식, 샌드백
    const said = steps.map((s) => [
      ...[3, 2, 1].map((n) => countdownClip(s, {}, n)),
      ...completionClips(s, {}),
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
    const options = { REST: 'whistle' };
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
    expect(completionClips(step, { REST: 'bell' })).toEqual(['bell']);
    expect(completionClips(step, {})).toEqual(['v_rest']);
  });

  it('라운드, 세트, 사이클이 끝날 때', () => {
    const t = makeTimer({ prepare_enabled: false, round_count: 2, set_count: 2, cycle_count: 2 }, 'TABATA');
    const ends = [...listSteps(buildSequence(t))]
      .filter((s) => s.interval_no === 2) // 라운드의 마지막 구간(휴식)
      .map((s) => completionClips(s, {}).join('+'));
    expect(ends).toEqual([
      'v_round_end',
      'v_set_end', // 1사이클 1세트 끝
      'v_round_end',
      'v_set_end+v_cycle_end', // 1사이클의 마지막 세트: 세트 종료 뒤에 사이클 알림
      'v_round_end',
      'v_set_end',
      'v_round_end',
      'finish', // 운동 전체의 끝
    ]);
    // 사이클 알림음만 바꾸면 세트 종료는 음성으로 세고, 사이클 자리에 효과음이 난다.
    const cycleEnd = [...listSteps(buildSequence(t))].filter((s) => s.interval_no === 2)[3];
    expect(completionClips(cycleEnd, { CYCLE: 'buzzer' })).toEqual(['v_set_end', 'buzzer']);
    expect(countdownClip(cycleEnd, { CYCLE: 'buzzer' }, 2)).toBe('v2');
    // 라운드 알림음을 바꾸면 라운드가 끝날 때 틱과 효과음이 난다.
    const roundEnd = [...listSteps(buildSequence(t))].filter((s) => s.interval_no === 2)[0];
    expect(countdownClip(roundEnd, { ROUND: 'bell' }, 1)).toBe('tick');
    expect(completionClips(roundEnd, { ROUND: 'bell' })).toEqual(['bell']);
  });

  it('3, 2, 1초 전이 아니면 세지 않는다', () => {
    const step = [...listSteps(buildSequence(bikeAndBag()))][1];
    expect(countdownClip(step, {}, 4)).toBeNull();
    expect(countdownClip(step, {}, 0)).toBeNull();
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
    expect([3, 2, 1].map((n) => countdownClip(prepare, {}, n))).toEqual(['v3', 'v2', 'v1']);
    expect(completionClips(prepare, {})).toEqual(['v_start']);
  });

  it('미리 듣기', () => {
    expect(previewClips('WORK', null)).toEqual(['v3', 'v2', 'v1', 'v_start']);
    expect(previewClips('CYCLE', null)).toEqual(['v_cycle_end']);
    expect(previewClips('REST', 'whistle')).toEqual(['whistle']);
  });
});
