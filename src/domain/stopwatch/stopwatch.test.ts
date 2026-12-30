import { describe, expect, it } from 'vitest';
import {
  STOPWATCH_MAX_MS,
  applyStopwatchElapsed,
  createStopwatch,
  formatStopwatch,
  markStopwatchHidden,
  pauseStopwatch,
  recordLap,
  resetStopwatch,
  resumeStopwatch,
  resumeStopwatchFromHidden,
  returnStopwatchFromHidden,
  startStopwatch,
  stopwatchElapsedMs,
  tickStopwatch,
} from './stopwatch';

const T0 = 1_800_000_000_000;
const sec = (s: number) => T0 + s * 1000;

describe('스톱워치 (FR-19, FR-20)', () => {
  it('시작, 일시정지, 재개: 실제 경과 시간으로 잰다', () => {
    let sw = startStopwatch(createStopwatch(), T0);
    expect(stopwatchElapsedMs(sw, sec(65))).toBe(65_000);
    sw = pauseStopwatch(sw, sec(65));
    expect(stopwatchElapsedMs(sw, sec(100))).toBe(65_000);
    sw = resumeStopwatch(sw, sec(100));
    expect(stopwatchElapsedMs(sw, sec(105))).toBe(70_000);
  });

  it('AC-08: 랩을 두 번 누르면 두 줄이 생기고 초기화하면 모두 사라진다', () => {
    let sw = startStopwatch(createStopwatch(), T0);
    sw = recordLap(sw, sec(12));
    sw = recordLap(sw, sec(30.5));
    expect(sw.laps).toEqual([
      { no: 1, elapsed_ms: 12_000 },
      { no: 2, elapsed_ms: 30_500 },
    ]);
    sw = resetStopwatch();
    expect(sw.laps).toEqual([]);
    expect(sw.phase).toBe('IDLE');
    expect(stopwatchElapsedMs(sw, sec(40))).toBe(0);
  });

  it('랩은 측정 중에만 기록된다', () => {
    const idle = createStopwatch();
    expect(recordLap(idle, T0)).toBe(idle);
    const paused = pauseStopwatch(startStopwatch(idle, T0), sec(5));
    expect(recordLap(paused, sec(6))).toBe(paused);
  });

  it('99:59:59에 닿으면 더 올라가지 않고 멈춘다', () => {
    let sw = startStopwatch(createStopwatch(), T0);
    const late = T0 + STOPWATCH_MAX_MS + 60_000;
    expect(stopwatchElapsedMs(sw, late)).toBe(STOPWATCH_MAX_MS);
    sw = tickStopwatch(sw, late);
    expect(sw.phase).toBe('PAUSED');
    expect(formatStopwatch(stopwatchElapsedMs(sw, late))).toBe('99:59:59');
    expect(resumeStopwatch(sw, late)).toBe(sw);
  });

  it('시:분:초로 보여 준다', () => {
    expect(formatStopwatch(0)).toBe('00:00:00');
    expect(formatStopwatch(65_999)).toBe('00:01:05');
    expect(formatStopwatch(3_600_000 + 23 * 60_000 + 4_000)).toBe('01:23:04');
  });

  it('iPhone 돌아옴 선택: 이어 하기는 가려진 시점에서, 반영하기는 흐른 시간을 더해 잰다', () => {
    const hidden = markStopwatchHidden(startStopwatch(createStopwatch(), T0), sec(20));
    const back = returnStopwatchFromHidden(hidden, sec(30));
    expect(back.prompt).toBe(true);
    expect(back.away_ms).toBe(10_000);
    expect(stopwatchElapsedMs(back.stopwatch, sec(30))).toBe(20_000); // 고르기 전에는 멈춰 있다

    const resumed = resumeStopwatchFromHidden(hidden, sec(30));
    expect(stopwatchElapsedMs(resumed, sec(31))).toBe(21_000);

    const applied = applyStopwatchElapsed(hidden, sec(30));
    expect(stopwatchElapsedMs(applied, sec(31))).toBe(31_000);
  });

  it('iPhone 돌아옴 선택: 3초보다 짧게 가려졌거나 일시정지 중이면 묻지 않는다', () => {
    const hidden = markStopwatchHidden(startStopwatch(createStopwatch(), T0), sec(20));
    const quick = returnStopwatchFromHidden(hidden, sec(22));
    expect(quick.prompt).toBe(false);
    expect(stopwatchElapsedMs(quick.stopwatch, sec(22))).toBe(22_000);

    const paused = pauseStopwatch(startStopwatch(createStopwatch(), T0), sec(5));
    expect(markStopwatchHidden(paused, sec(6)).hidden).toBeNull();
    expect(returnStopwatchFromHidden(paused, sec(60)).prompt).toBe(false);
  });
});
