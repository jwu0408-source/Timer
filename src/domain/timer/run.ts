import { HIDDEN_PROMPT_MIN_MS, type HiddenMark } from '../hidden';
import { buildSequence, type Sequence, type Step } from './sequence';
import type { Timer } from './types';

// 타이머 실행 상태 (CLAUDE.md 5.2, 5.3, 5.5).
// 1초씩 빼지 않는다. 기준 시각(anchor_at)과 그때까지의 누적 진행 시간(base_elapsed_ms)을
// 기억하고, 물을 때마다 `지금 − 기준 시각`으로 경과 시간을 구한다.
// 모든 함수는 지금 시각(now, Date.now() 값)을 받아 새 상태를 돌려주는 순수 함수다.

export type RunPhase = 'IDLE' | 'RUNNING' | 'PAUSED' | 'FINISHED';
export type RunStatus = 'IDLE' | 'PREPARE' | 'INTERVAL' | 'COOLDOWN' | 'PAUSED' | 'FINISHED';

export type TimerRun = {
  seq: Sequence;
  phase: RunPhase;
  anchor_at: number;
  base_elapsed_ms: number;
  /** 다음에 낼 이벤트의 위치: 몇 번째 단계의 몇 번째 이벤트인지 */
  cursor: { step: number; stage: number };
  /** iPhone 웹앱: 진행 중 화면이 가려졌고 아직 사용자가 고르지 않았다 */
  hidden: HiddenMark | null;
};

export type TimerEvent =
  | { type: 'TimerStarted' }
  /** 단계가 끝나기 3, 2, 1초 전. 무슨 알림인지는 step.end_cues */
  | { type: 'IntervalEnding'; step: Step; seconds_left: number }
  /** 단계가 끝나고 다음 단계로 넘어감. 울릴 알림은 step.end_cues */
  | { type: 'IntervalCompleted'; step: Step; next: Step }
  | { type: 'TimerPaused' }
  | { type: 'TimerResumed' }
  | { type: 'TimerReset' }
  /** 운동 전체가 끝남. 축하 알림을 한 번 울린다 */
  | { type: 'TimerFinished' };

export type RunResult = { run: TimerRun; events: TimerEvent[] };

export type RunView = {
  status: RunStatus;
  /** 지금 보여 줄 단계. 대기는 첫 단계, 종료는 마지막 단계 */
  step: Step;
  next_step: Step | null;
  step_remaining_ms: number;
  /** 화면에 보이는 남은 초 (올림) */
  step_remaining_sec: number;
  total_ms: number;
  total_remaining_ms: number;
  total_remaining_sec: number;
  /** 돌아옴 선택 팝업을 띄우고 기다리는 중 */
  awaiting_hidden_choice: boolean;
};

const COUNTDOWN_MAX = 3;
const none = (run: TimerRun): RunResult => ({ run, events: [] });

export function createRun(timer: Timer): TimerRun {
  return idle(buildSequence(timer));
}

function idle(seq: Sequence): TimerRun {
  return {
    seq,
    phase: 'IDLE',
    anchor_at: 0,
    base_elapsed_ms: 0,
    cursor: { step: 0, stage: 0 },
    hidden: null,
  };
}

/** 지금까지의 진행 시간(ms). 일시정지와 돌아옴 선택 대기 중에는 멈춰 있다 */
export function elapsedAt(run: TimerRun, now: number): number {
  switch (run.phase) {
    case 'IDLE':
      return 0;
    case 'FINISHED':
      return run.seq.total_ms;
    case 'PAUSED':
      return run.base_elapsed_ms;
    case 'RUNNING':
      if (run.hidden) return run.hidden.elapsed_ms;
      return Math.min(
        run.seq.total_ms,
        run.base_elapsed_ms + Math.max(0, now - run.anchor_at),
      );
  }
}

/** 단계가 끝나기 전 세는 횟수. 3초보다 짧은 단계는 남은 초만큼만 센다 */
function countdownCount(step: Step): number {
  return Math.min(COUNTDOWN_MAX, step.duration_sec);
}

/** 경과 시간에 맞는 이벤트 위치. 이미 지난 이벤트는 건너뛴다 */
function cursorAt(seq: Sequence, elapsed_ms: number): TimerRun['cursor'] {
  const step = seq.stepAt(seq.indexAt(elapsed_ms));
  const m = countdownCount(step);
  let stage = 0;
  while (stage < m && step.end_ms - (m - stage) * 1000 <= elapsed_ms) stage++;
  return { step: step.index, stage };
}

const finished = (run: TimerRun): TimerRun => ({ ...run, phase: 'FINISHED', hidden: null });

/** StartTimer: 대기에서 첫 단계를 시작한다 */
export function startTimer(run: TimerRun, now: number): RunResult {
  if (run.phase !== 'IDLE') return none(run);
  return {
    run: { ...idle(run.seq), phase: 'RUNNING', anchor_at: now },
    events: [{ type: 'TimerStarted' }],
  };
}

/**
 * 화면을 그릴 때마다 부른다. 그사이 지난 시점의 이벤트
 * (IntervalEnding, IntervalCompleted, TimerFinished)를 순서대로 낸다.
 */
export function tick(run: TimerRun, now: number): RunResult {
  if (run.phase !== 'RUNNING' || run.hidden) return none(run);
  const { seq } = run;
  const elapsed = elapsedAt(run, now);
  const events: TimerEvent[] = [];
  let { step: stepIdx, stage } = run.cursor;

  for (;;) {
    const step = seq.stepAt(stepIdx);
    const m = countdownCount(step);
    if (stage < m) {
      const seconds_left = m - stage;
      if (step.end_ms - seconds_left * 1000 > elapsed) break;
      events.push({ type: 'IntervalEnding', step, seconds_left });
      stage++;
      continue;
    }
    if (step.end_ms > elapsed) break;
    if (stepIdx === seq.step_count - 1) {
      events.push({ type: 'TimerFinished' });
      return { run: finished(run), events };
    }
    const next = seq.stepAt(stepIdx + 1);
    events.push({ type: 'IntervalCompleted', step, next });
    stepIdx++;
    stage = 0;
  }
  if (events.length === 0) return none(run);
  return { run: { ...run, cursor: { step: stepIdx, stage } }, events };
}

/**
 * 화면이 다시 보일 때(Android) 위치를 다시 맞춘다. 그사이 지나간 전환의 소리는
 * 다시 울리지 않도록 이벤트를 내지 않는다. 전체 시간이 이미 지났으면 종료로 처리한다.
 */
export function catchUp(run: TimerRun, now: number): RunResult {
  if (run.phase !== 'RUNNING' || run.hidden) return none(run);
  const elapsed = elapsedAt(run, now);
  if (elapsed >= run.seq.total_ms) {
    return { run: finished(run), events: [{ type: 'TimerFinished' }] };
  }
  return { run: { ...run, cursor: cursorAt(run.seq, elapsed) }, events: [] };
}

/** PauseTimer: 남은 시간과 위치를 유지하고 멈춘다. 전화 수신(Android)에도 쓴다 */
export function pauseTimer(run: TimerRun, now: number): RunResult {
  const t = tick(run, now);
  if (t.run.phase !== 'RUNNING') return t;
  return {
    run: { ...t.run, phase: 'PAUSED', base_elapsed_ms: elapsedAt(t.run, now), hidden: null },
    events: [...t.events, { type: 'TimerPaused' }],
  };
}

/** ResumeTimer: 멈춘 시점의 남은 시간에서 이어 간다 */
export function resumeTimer(run: TimerRun, now: number): RunResult {
  if (run.phase !== 'PAUSED') return none(run);
  return { run: { ...run, phase: 'RUNNING', anchor_at: now }, events: [{ type: 'TimerResumed' }] };
}

/** ResetTimer: 확인 없이 첫 단계의 처음 시간으로 되돌린다 */
export function resetTimer(run: TimerRun): RunResult {
  if (run.phase === 'IDLE') return none(run);
  return { run: idle(run.seq), events: [{ type: 'TimerReset' }] };
}

/**
 * SkipInterval: 다음 단계를 처음 시간부터 시작한다. 전체 남은 시간은 건너뛴 만큼 줄어든다.
 * 마지막 단계에서 건너뛰면 종료로 간다.
 */
export function skipInterval(run: TimerRun, now: number): RunResult {
  if (run.phase !== 'RUNNING' || run.hidden) return none(run);
  const t = tick(run, now);
  if (t.run.phase !== 'RUNNING') return t;
  const { seq } = t.run;
  const idx = seq.indexAt(elapsedAt(t.run, now));
  if (idx === seq.step_count - 1) {
    return { run: finished(t.run), events: [...t.events, { type: 'TimerFinished' }] };
  }
  return {
    run: {
      ...t.run,
      anchor_at: now,
      base_elapsed_ms: seq.stepAt(idx).end_ms,
      cursor: { step: idx + 1, stage: 0 },
    },
    events: t.events,
  };
}

/** 축하 알림이 끝나면 같은 타이머의 대기 상태로 돌아간다 */
export function returnToIdle(run: TimerRun): TimerRun {
  return run.phase === 'FINISHED' ? idle(run.seq) : run;
}

// ── iPhone 웹앱: 돌아옴 선택 (5.5) ─────────────────────────────

/** 화면이 가려지는 순간의 시각과 위치를 기억한다. 진행 중일 때만 */
export function markHidden(run: TimerRun, now: number): TimerRun {
  if (run.phase !== 'RUNNING' || run.hidden) return run;
  return { ...run, hidden: { at: now, elapsed_ms: elapsedAt(run, now) } };
}

export type ReturnResult = RunResult & {
  /** true면 돌아옴 선택 팝업을 띄운다 */
  prompt: boolean;
  /** 자리를 비운 시간(ms). 팝업 문구에 쓴다 */
  away_ms: number;
};

/**
 * 화면으로 돌아왔을 때 부른다. 가려진 시간이 짧으면 묻지 않고 지난 시간을 반영하고,
 * 길면 run을 멈춘 채로 두고 prompt를 true로 돌려준다.
 */
export function returnFromHidden(run: TimerRun, now: number): ReturnResult {
  if (run.phase !== 'RUNNING' || !run.hidden) {
    return { run, events: [], prompt: false, away_ms: 0 };
  }
  const away_ms = Math.max(0, now - run.hidden.at);
  if (away_ms < HIDDEN_PROMPT_MIN_MS) {
    return { ...applyElapsed(run, now), prompt: false, away_ms };
  }
  return { run, events: [], prompt: true, away_ms };
}

/** ResumeFromHidden: 화면이 가려진 시점의 구간과 남은 시간에서 바로 이어서 센다 */
export function resumeFromHidden(run: TimerRun, now: number): RunResult {
  if (run.phase !== 'RUNNING' || !run.hidden) return none(run);
  return {
    run: { ...run, anchor_at: now, base_elapsed_ms: run.hidden.elapsed_ms, hidden: null },
    events: [{ type: 'TimerResumed' }],
  };
}

/** ApplyElapsed: 누른 순간까지의 실제 경과 시간으로 다시 계산하고 계속 센다 */
export function applyElapsed(run: TimerRun, now: number): RunResult {
  if (run.phase !== 'RUNNING' || !run.hidden) return none(run);
  const r = catchUp({ ...run, hidden: null }, now);
  if (r.run.phase === 'FINISHED') return r;
  return { run: r.run, events: [{ type: 'TimerResumed' }] };
}

// ── 화면에 보여 줄 값 ─────────────────────────────────────────

export function getView(run: TimerRun, now: number): RunView {
  const { seq } = run;
  const elapsed = elapsedAt(run, now);
  const step = seq.stepAt(seq.indexAt(elapsed));
  const step_remaining_ms = Math.max(0, step.end_ms - elapsed);
  const total_remaining_ms = Math.max(0, seq.total_ms - elapsed);
  let status: RunStatus;
  if (run.phase === 'RUNNING') status = step.kind;
  else status = run.phase;
  return {
    status,
    step,
    next_step: step.index < seq.step_count - 1 ? seq.stepAt(step.index + 1) : null,
    step_remaining_ms,
    step_remaining_sec: Math.ceil(step_remaining_ms / 1000),
    total_ms: seq.total_ms,
    total_remaining_ms,
    total_remaining_sec: Math.ceil(total_remaining_ms / 1000),
    awaiting_hidden_choice: run.phase === 'RUNNING' && run.hidden !== null,
  };
}
