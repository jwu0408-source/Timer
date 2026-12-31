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
import { HiddenReturnDialog } from '../components/HiddenReturnDialog';
import { Icon } from '../components/Icon';
import './TimerEditScreen.css';
import './TimerScreen.css';
import './StopwatchScreen.css';

const FROZEN_GAP_MS = 1500;
const ZERO = formatStopwatch(0);

/** "03:27.45"를 글자마다 고정된 칸에 그린다. 점부터 뒤(1/100초)는 작은 글자다 */
function StopwatchTime({
  text,
  className,
  cells,
}: {
  text: string;
  className?: string;
  cells?: (el: HTMLSpanElement | null, i: number) => void;
}) {
  const dot = text.indexOf('.');
  return (
    <span className={`digits sw-time${className ? ` ${className}` : ''}`} role="text" aria-label={text}>
      {[...text].map((ch, i) => (
        <span
          key={i}
          ref={cells ? (el) => cells(el, i) : undefined}
          className={ch === ':' ? 'is-sep' : i === dot ? 'is-frac is-sep' : i > dot ? 'is-frac' : undefined}
          aria-hidden="true"
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

/** SCR-STW-01 스톱워치. 아무것도 저장하지 않는다. 뒤로 가면 측정과 랩을 버린다 */
export function StopwatchScreen() {
  const swRef = useRef<Stopwatch>(null as unknown as Stopwatch);
  if (swRef.current === null) swRef.current = createStopwatch();
  const [sw, setSw] = useState(swRef.current);
  // 큰 숫자는 화면을 그릴 때마다(1초에 60번쯤) 바뀌므로 React 상태를 거치지 않고 칸의 글자만 바꾼다.
  const cells = useRef<(HTMLSpanElement | null)[]>([]);
  const shown = useRef(ZERO);
  const paint = useCallback((elapsed_ms: number, label: boolean) => {
    const text = formatStopwatch(elapsed_ms);
    if (text !== shown.current) {
      for (let i = 0; i < text.length; i++) {
        const el = cells.current[i];
        if (el && text[i] !== shown.current[i]) el.textContent = text[i]!;
      }
      // 읽어 주는 글은 초가 바뀔 때와 멈췄을 때만 바꾼다
      if (label || text.slice(0, 5) !== shown.current.slice(0, 5)) {
        cells.current[0]?.parentElement?.setAttribute('aria-label', text);
      }
      shown.current = text;
    } else if (label) {
      cells.current[0]?.parentElement?.setAttribute('aria-label', text);
    }
  }, []);
  const [awayMs, setAwayMs] = useState<number | null>(null);
  const lastPump = useRef(0);

  const commit = useCallback((next: Stopwatch) => {
    swRef.current = next;
    setSw(next);
    paint(stopwatchElapsedMs(next, Date.now()), true);
  }, [paint]);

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
          const next = tickStopwatch(cur, now); // 99:59.99에 닿으면 멈춘다
          if (next !== cur) commit(next);
          else paint(stopwatchElapsedMs(cur, now), false);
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
  }, [commit, comeBack, paint]);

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
          <StopwatchTime
            className="sw-digits"
            text={ZERO}
            cells={(el, i) => {
              cells.current[i] = el;
            }}
          />
          <div className="sw-unit">분 : 초 . 1/100초</div>
        </div>

        {laps.length > 0 && (
          <div className="sw-laps">
            {laps.map((lap) => (
              <div key={lap.no} className="sw-lap">
                <span className="sw-lap-no">랩 {lap.no}</span>
                <StopwatchTime className="sw-lap-time" text={formatStopwatch(lap.elapsed_ms)} />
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
