import { useCallback, useEffect, useRef, useState } from 'react';
import { handleBack } from '../../app/nav';
import { platform } from '../../app/services';
import {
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
  type Stopwatch,
} from '../../domain/stopwatch/stopwatch';
import { Digits } from '../components/Digits';
import { HiddenReturnDialog } from '../components/HiddenReturnDialog';
import { Icon } from '../components/Icon';
import './TimerEditScreen.css';
import './TimerScreen.css';
import './StopwatchScreen.css';

const FROZEN_GAP_MS = 1500;

/** SCR-STW-01 스톱워치. 아무것도 저장하지 않는다. 뒤로 가면 측정과 랩을 버린다 */
export function StopwatchScreen() {
  const swRef = useRef<Stopwatch>(null as unknown as Stopwatch);
  if (swRef.current === null) swRef.current = createStopwatch();
  const [sw, setSw] = useState(swRef.current);
  const [clock, setClock] = useState('00:00:00');
  const [awayMs, setAwayMs] = useState<number | null>(null);
  const lastPump = useRef(0);

  const commit = useCallback((next: Stopwatch) => {
    swRef.current = next;
    setSw(next);
    setClock(formatStopwatch(stopwatchElapsedMs(next, Date.now())));
  }, []);

  const comeBack = useCallback(
    (now: number) => {
      const r = returnStopwatchFromHidden(swRef.current, now);
      commit(r.stopwatch);
      if (r.prompt) setAwayMs(r.away_ms);
    },
    [commit],
  );

  useEffect(() => {
    const pump = () => {
      const now = Date.now();
      const cur = swRef.current;
      if (cur.phase === 'RUNNING' && !cur.hidden) {
        const frozen = lastPump.current > 0 && now - lastPump.current > FROZEN_GAP_MS;
        if (frozen && platform.backgroundMode === 'ASK_ON_RETURN') {
          swRef.current = markStopwatchHidden(cur, lastPump.current);
          comeBack(now);
        } else {
          const next = tickStopwatch(cur, now); // 99:59:59에 닿으면 멈춘다
          if (next !== cur) commit(next);
          else setClock(formatStopwatch(stopwatchElapsedMs(cur, now)));
        }
      }
      lastPump.current = now;
    };
    let raf = requestAnimationFrame(function loop() {
      pump();
      raf = requestAnimationFrame(loop);
    });
    const backup = setInterval(pump, 250);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(backup);
    };
  }, [commit, comeBack]);

  useEffect(
    () =>
      platform.onVisibilityChange((hidden) => {
        const now = Date.now();
        const cur = swRef.current;
        if (platform.backgroundMode !== 'ASK_ON_RETURN') {
          if (!hidden) commit(tickStopwatch(cur, now));
          return;
        }
        if (hidden) {
          swRef.current = markStopwatchHidden(cur, now);
          return;
        }
        const frozen = lastPump.current > 0 && now - lastPump.current > FROZEN_GAP_MS;
        if (frozen && cur.phase === 'RUNNING' && !cur.hidden) {
          swRef.current = markStopwatchHidden(cur, lastPump.current);
        }
        comeBack(now);
        lastPump.current = now;
      }),
    [commit, comeBack],
  );

  // 전화가 오면 자동으로 멈춘다 (Android).
  useEffect(
    () => platform.onIncomingCall(() => commit(pauseStopwatch(swRef.current, Date.now()))),
    [commit],
  );

  const running = sw.phase === 'RUNNING';
  const idle = sw.phase === 'IDLE';
  const paused = sw.phase === 'PAUSED';

  useEffect(() => {
    platform.setKeepAwake(running);
    return () => platform.setKeepAwake(false);
  }, [running]);

  const act = (fn: (cur: Stopwatch, now: number) => Stopwatch) => () => {
    lastPump.current = Date.now();
    commit(fn(swRef.current, Date.now()));
  };
  const laps = [...sw.laps].reverse(); // 최근 랩이 위

  return (
    <div className="screen tm">
      <header className="topbar">
        <button type="button" className="topbar-back" aria-label="뒤로" onClick={handleBack}>
          <Icon name="back" />
        </button>
        <h1 className="topbar-title">스톱워치</h1>
      </header>

      <div className="sw-body">
        <div className={`sw-clock${laps.length > 0 ? ' has-laps' : ''}${paused ? ' is-paused' : ''}`}>
          {paused && (
            <div className="tm-paused">
              <Icon name="pause" size={14} />
              일시정지
            </div>
          )}
          <Digits className="sw-digits" text={clock} />
          <div className="sw-unit">시 : 분 : 초</div>
        </div>

        {laps.length > 0 && (
          <div className="sw-laps">
            {laps.map((lap) => (
              <div key={lap.no} className="sw-lap">
                <span>랩 {lap.no}</span>
                <b>{formatStopwatch(lap.elapsed_ms)}</b>
              </div>
            ))}
          </div>
        )}

        <div className="tm-controls">
          <button
            type="button"
            className="tm-side"
            disabled={idle}
            onClick={() => {
              setAwayMs(null);
              commit(resetStopwatch());
            }}
          >
            <i>
              <Icon name="reset" />
            </i>
            <span>초기화</span>
          </button>
          {running ? (
            <button type="button" className="tm-main" onClick={act(pauseStopwatch)}>
              <Icon name="pause" size={22} />
              일시정지
            </button>
          ) : (
            <button
              type="button"
              className="tm-main"
              onClick={act(idle ? startStopwatch : resumeStopwatch)}
            >
              <Icon name="play" size={22} />
              {idle ? '시작' : '재개'}
            </button>
          )}
          <button type="button" className="tm-side" disabled={!running} onClick={act(recordLap)}>
            <i>
              <Icon name="flag" />
            </i>
            <span>랩</span>
          </button>
        </div>
      </div>

      {awayMs !== null && sw.hidden && (
        <HiddenReturnDialog
          awayMs={awayMs}
          onResumeFromHidden={() => {
            setAwayMs(null);
            act(resumeStopwatchFromHidden)();
          }}
          onApplyElapsed={() => {
            setAwayMs(null);
            act(applyStopwatchElapsed)();
          }}
        />
      )}
    </div>
  );
}
