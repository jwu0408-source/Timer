import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyElapsed,
  catchUp,
  createRun,
  getView,
  markHidden,
  pauseTimer,
  resetTimer,
  resumeFromHidden,
  resumeTimer,
  returnFromHidden,
  returnToIdle,
  skipInterval,
  startTimer,
  tick,
  type RunResult,
  type RunView,
  type TimerRun,
} from '../domain/timer/run';
import { FINISH_CUE_MS } from '../domain/sound/cues';
import type { Timer } from '../domain/timer/types';
import { platform } from './services';
import { emitTimerEvent } from './timerEvents';
import { useTimers } from './timersStore';


/** 화면이 가려졌다는 알림 없이 이만큼 멈춰 있었으면 가려졌던 것으로 본다 (iPhone 웹앱) */
const FROZEN_GAP_MS = 1500;

const NOTICE_KEY = 'notification-notice-shown';

const sameView = (a: RunView, b: RunView) =>
  a.status === b.status &&
  a.step.index === b.step.index &&
  a.step_remaining_sec === b.step_remaining_sec &&
  a.total_remaining_sec === b.total_remaining_sec &&
  a.awaiting_hidden_choice === b.awaiting_hidden_choice;

/**
 * 타이머 하나의 실행 상태를 화면에 이어 준다 (SCR-TMR-04).
 * 시간은 도메인(run.ts)이 실제 경과 시간으로 계산하고, 여기서는 때맞춰 물어보기만 한다.
 */
export function useTimerRun(timer: Timer) {
  const runRef = useRef<TimerRun>(null as unknown as TimerRun);
  if (runRef.current === null) runRef.current = createRun(timer);
  const timerRef = useRef(timer);
  timerRef.current = timer;

  const [view, setView] = useState<RunView>(() => getView(runRef.current, Date.now()));
  /** 돌아옴 선택 팝업을 띄우는 중이면 자리를 비운 시간(ms) */
  const [awayMs, setAwayMs] = useState<number | null>(null);
  /** 알림 권한을 거부했을 때 한 번만 보여 주는 안내 */
  const [notice, setNotice] = useState(false);
  const lastPump = useRef(0);
  const finishHold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const refresh = useCallback(() => {
    const next = getView(runRef.current, Date.now());
    setView((prev) => (sameView(prev, next) ? prev : next));
  }, []);

  const commit = useCallback(
    ({ run, events }: RunResult) => {
      runRef.current = run;
      for (const e of events) emitTimerEvent(timerRef.current, e);
      if (events.some((e) => e.type === 'TimerFinished')) {
        // 축하 알림이 끝나면 같은 타이머의 대기 상태로 돌아간다.
        clearTimeout(finishHold.current);
        finishHold.current = setTimeout(() => {
          runRef.current = returnToIdle(runRef.current);
          refresh();
        }, FINISH_CUE_MS);
      }
      refresh();
    },
    [refresh],
  );

  /** 화면으로 돌아왔을 때 */
  const comeBack = useCallback(
    (now: number) => {
      if (platform.backgroundMode === 'KEEP_RUNNING') {
        commit(catchUp(runRef.current, now));
        return;
      }
      const r = returnFromHidden(runRef.current, now);
      commit(r);
      if (r.prompt) setAwayMs(r.away_ms);
    },
    [commit],
  );

  // 그릴 때마다 지난 시점의 이벤트를 낸다.
  useEffect(() => {
    const pump = () => {
      const now = Date.now();
      const run = runRef.current;
      if (run.phase === 'RUNNING' && !run.hidden) {
        const frozen = lastPump.current > 0 && now - lastPump.current > FROZEN_GAP_MS;
        if (frozen && platform.backgroundMode === 'ASK_ON_RETURN') {
          runRef.current = markHidden(run, lastPump.current);
          comeBack(now);
        } else {
          const r = tick(run, now);
          if (r.events.length > 0) commit(r);
          else refresh();
        }
      }
      lastPump.current = now;
    };
    let raf = requestAnimationFrame(function loop() {
      pump();
      raf = requestAnimationFrame(loop);
    });
    // 화면을 그리지 않는 동안(Android 백그라운드)에도 이벤트를 내기 위한 보조 타이머.
    const backup = setInterval(pump, 250);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(backup);
    };
  }, [commit, comeBack, refresh]);

  useEffect(
    () =>
      platform.onVisibilityChange((hidden) => {
        const now = Date.now();
        if (!hidden) {
          // 가려진다는 알림을 받지 못한 채 멈춰 있었으면 마지막으로 움직인 때를 가려진 때로 본다.
          const run = runRef.current;
          const frozen = lastPump.current > 0 && now - lastPump.current > FROZEN_GAP_MS;
          if (frozen && run.phase === 'RUNNING' && !run.hidden && platform.backgroundMode === 'ASK_ON_RETURN') {
            runRef.current = markHidden(run, lastPump.current);
          }
          comeBack(now);
          lastPump.current = now;
        } else if (platform.backgroundMode === 'ASK_ON_RETURN') {
          // 가려지는 순간의 시각과 위치를 기억해 둔다 (5.5).
          commit(tick(runRef.current, now));
          runRef.current = markHidden(runRef.current, now);
        }
      }),
    [commit, comeBack],
  );

  // 전화가 오면 자동으로 멈춘다 (Android, FR-14).
  useEffect(
    () => platform.onIncomingCall(() => commit(pauseTimer(runRef.current, Date.now()))),
    [commit],
  );

  // 화면 켜짐 유지는 준비, 구간, 쿨다운에서만 한다.
  const active =
    view.status === 'PREPARE' || view.status === 'INTERVAL' || view.status === 'COOLDOWN';
  useEffect(() => {
    platform.setKeepAwake(active);
    return () => platform.setKeepAwake(false);
  }, [active]);

  useEffect(
    () => () => {
      clearTimeout(finishHold.current);
      // AbandonTimer: 화면을 나가면 진행을 버리고 나던 소리도 끈다.
      emitTimerEvent(timerRef.current, { type: 'TimerAbandoned' });
    },
    [],
  );

  return {
    view,
    seq: runRef.current.seq,
    awayMs,
    notice,
    dismissNotice: () => setNotice(false),

    /** StartTimer */
    start() {
      if (runRef.current.phase !== 'IDLE') return;
      const t = timerRef.current;
      void useTimers.getState().markUsed(t.id);
      void platform.requestNotificationPermission().then((granted) => {
        if (granted || localStorage.getItem(NOTICE_KEY)) return;
        localStorage.setItem(NOTICE_KEY, '1');
        setNotice(true);
      });
      lastPump.current = Date.now();
      commit(startTimer(runRef.current, Date.now()));
    },
    /** PauseTimer */
    pause: () => commit(pauseTimer(runRef.current, Date.now())),
    /** ResumeTimer */
    resume() {
      lastPump.current = Date.now();
      commit(resumeTimer(runRef.current, Date.now()));
    },
    /** ResetTimer: 확인 없이 */
    reset() {
      clearTimeout(finishHold.current);
      setAwayMs(null);
      commit(resetTimer(runRef.current));
    },
    /** SkipInterval */
    skip() {
      emitTimerEvent(timerRef.current, { type: 'IntervalSkipped' });
      commit(skipInterval(runRef.current, Date.now()));
    },
    /** 멈춘 곳부터 이어 하기 */
    resumeFromHidden() {
      setAwayMs(null);
      lastPump.current = Date.now();
      commit(resumeFromHidden(runRef.current, Date.now()));
    },
    /** 지난 시간 반영하기 */
    applyElapsed() {
      setAwayMs(null);
      lastPump.current = Date.now();
      commit(applyElapsed(runRef.current, Date.now()));
    },
  };
}
