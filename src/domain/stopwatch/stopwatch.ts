import {
  HIDDEN_PROMPT_MIN_MS,
  STOPWATCH_USES_HIDDEN_PROMPT,
  type HiddenMark,
} from '../hidden';

// 스톱워치 (CLAUDE.md 5.3 끝, 7.6). 아무것도 저장하지 않는다.
// 타이머와 같이 실제 경과 시간으로 계산한다.

/** 99:59.99 (분:초.1/100초). 여기에 닿으면 더 올라가지 않고 멈춘다 */
export const STOPWATCH_MAX_MS = (99 * 60 + 59) * 1000 + 990;

export type StopwatchPhase = 'IDLE' | 'RUNNING' | 'PAUSED';
export type Lap = { no: number; elapsed_ms: number };

export type Stopwatch = {
  phase: StopwatchPhase;
  anchor_at: number;
  base_elapsed_ms: number;
  /** 누른 순서대로. 화면에서는 최근 랩을 위에 보여 준다 */
  laps: Lap[];
  /** iPhone 웹앱: 측정 중 화면이 가려졌고 아직 사용자가 고르지 않았다 */
  hidden: HiddenMark | null;
};

export function createStopwatch(): Stopwatch {
  return { phase: 'IDLE', anchor_at: 0, base_elapsed_ms: 0, laps: [], hidden: null };
}

export function stopwatchElapsedMs(sw: Stopwatch, now: number): number {
  if (sw.phase !== 'RUNNING') return sw.base_elapsed_ms;
  if (sw.hidden) return sw.hidden.elapsed_ms;
  return Math.min(STOPWATCH_MAX_MS, sw.base_elapsed_ms + Math.max(0, now - sw.anchor_at));
}

/** StartStopwatch */
export function startStopwatch(sw: Stopwatch, now: number): Stopwatch {
  if (sw.phase !== 'IDLE') return sw;
  return { ...createStopwatch(), phase: 'RUNNING', anchor_at: now };
}

/** PauseStopwatch. 전화 수신(Android)에도 쓴다 */
export function pauseStopwatch(sw: Stopwatch, now: number): Stopwatch {
  if (sw.phase !== 'RUNNING') return sw;
  return { ...sw, phase: 'PAUSED', base_elapsed_ms: stopwatchElapsedMs(sw, now), hidden: null };
}

/** ResumeStopwatch. 99:59.99에 닿아 멈춘 뒤에는 이어 가지 않는다 */
export function resumeStopwatch(sw: Stopwatch, now: number): Stopwatch {
  if (sw.phase !== 'PAUSED' || sw.base_elapsed_ms >= STOPWATCH_MAX_MS) return sw;
  return { ...sw, phase: 'RUNNING', anchor_at: now };
}

/** ResetStopwatch: 어느 상태에서든 대기로 가고 랩이 지워진다 */
export function resetStopwatch(): Stopwatch {
  return createStopwatch();
}

/** RecordLap: 측정 중에만. 랩 번호와 누른 시점의 경과 시간을 한 줄 더한다 */
export function recordLap(sw: Stopwatch, now: number): Stopwatch {
  if (sw.phase !== 'RUNNING' || sw.hidden) return sw;
  const lap: Lap = { no: sw.laps.length + 1, elapsed_ms: stopwatchElapsedMs(sw, now) };
  return { ...sw, laps: [...sw.laps, lap] };
}

/** 화면을 그릴 때마다 부른다. 99:59.99에 닿았으면 멈춘다 */
export function tickStopwatch(sw: Stopwatch, now: number): Stopwatch {
  if (sw.phase !== 'RUNNING' || sw.hidden) return sw;
  if (stopwatchElapsedMs(sw, now) < STOPWATCH_MAX_MS) return sw;
  return { ...sw, phase: 'PAUSED', base_elapsed_ms: STOPWATCH_MAX_MS };
}

// ── iPhone 웹앱: 돌아옴 선택 (5.5) ─────────────────────────────

export function markStopwatchHidden(sw: Stopwatch, now: number): Stopwatch {
  if (sw.phase !== 'RUNNING' || sw.hidden) return sw;
  return { ...sw, hidden: { at: now, elapsed_ms: stopwatchElapsedMs(sw, now) } };
}

export type StopwatchReturn = { stopwatch: Stopwatch; prompt: boolean; away_ms: number };

/** 화면으로 돌아왔을 때 부른다. prompt가 true면 돌아옴 선택 팝업을 띄운다 */
export function returnStopwatchFromHidden(sw: Stopwatch, now: number): StopwatchReturn {
  if (sw.phase !== 'RUNNING' || !sw.hidden) return { stopwatch: sw, prompt: false, away_ms: 0 };
  const away_ms = Math.max(0, now - sw.hidden.at);
  if (!STOPWATCH_USES_HIDDEN_PROMPT || away_ms < HIDDEN_PROMPT_MIN_MS) {
    return { stopwatch: applyStopwatchElapsed(sw, now), prompt: false, away_ms };
  }
  return { stopwatch: sw, prompt: true, away_ms };
}

/** ResumeFromHidden: 가려진 시점의 시간에서 다시 잰다 */
export function resumeStopwatchFromHidden(sw: Stopwatch, now: number): Stopwatch {
  if (sw.phase !== 'RUNNING' || !sw.hidden) return sw;
  return { ...sw, anchor_at: now, base_elapsed_ms: sw.hidden.elapsed_ms, hidden: null };
}

/** ApplyElapsed: 그동안 흐른 시간을 더해 계속 잰다 */
export function applyStopwatchElapsed(sw: Stopwatch, now: number): Stopwatch {
  if (sw.phase !== 'RUNNING' || !sw.hidden) return sw;
  return tickStopwatch({ ...sw, hidden: null }, now);
}

/** 분:초.1/100초 (예: 03:27.45). 1/100초 아래는 버린다 */
export function formatStopwatch(elapsed_ms: number): string {
  const cs = Math.floor(Math.min(Math.max(0, elapsed_ms), STOPWATCH_MAX_MS) / 10);
  const p = (v: number) => String(v).padStart(2, '0');
  return `${p(Math.floor(cs / 6000))}:${p(Math.floor(cs / 100) % 60)}.${p(cs % 100)}`;
}
