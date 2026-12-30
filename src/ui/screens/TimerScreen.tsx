import { useEditor } from '../../app/editorStore';
import { useBackHandler, useNav } from '../../app/nav';
import { useTimers } from '../../app/timersStore';
import { useTimerRun } from '../../app/useTimerRun';
import type { RunView } from '../../domain/timer/run';
import type { Timer } from '../../domain/timer/types';
import { charLength } from '../../domain/timer/validate';
import { Digits } from '../components/Digits';
import { HiddenReturnDialog } from '../components/HiddenReturnDialog';
import { Icon } from '../components/Icon';
import { formatClock, withObjectParticle } from '../format';
import './TimerScreen.css';

/** SCR-TMR-04 타이머 */
export function TimerScreen({ timerId }: { timerId: string }) {
  const timer = useTimers((s) => s.timers.find((t) => t.id === timerId));
  if (!timer) return <div className="screen" />;
  // 편집해서 저장하면 설정이 바뀌므로 실행 상태를 새로 만든다.
  return <TimerRunView key={`${timer.id}:${timer.updated_at}`} timer={timer} />;
}

/** 다음 구간 안내 (예: "바이크 01:00", "2세트 · 바이크 01:00") */
function nextText({ step, next_step: next }: RunView): string | null {
  if (!next) return null;
  const where =
    next.cycle !== step.cycle
      ? `${next.cycle}사이클 · `
      : next.set !== step.set
        ? `${next.set}세트 · `
        : '';
  return `${where}${next.name} ${formatClock(next.duration_sec)}`;
}

function TimerRunView({ timer }: { timer: Timer }) {
  const run = useTimerRun(timer);
  const nav = useNav.getState();
  const { view, seq } = run;
  const { status, step } = view;

  const running = status === 'PREPARE' || status === 'INTERVAL' || status === 'COOLDOWN';
  const idle = status === 'IDLE';
  const paused = status === 'PAUSED';
  const finished = status === 'FINISHED';

  // 진행 중(준비, 구간, 쿨다운, 일시정지)에는 뒤로 가기 키로 나가지 않고 X로만 나간다.
  useBackHandler(() => true, running || paused);

  const tone =
    step.kind === 'INTERVAL' ? (step.interval_type === 'WORK' ? 'is-work' : 'is-rest') : 'is-prepare';
  const totalSec = Math.round(view.total_ms / 1000);
  const progress = totalSec > 0 ? (totalSec - view.total_remaining_sec) / totalSec : 0;
  const totalClock = formatClock(totalSec);
  const next = nextText(view);
  // 구간 이름은 20자까지다. 길면 글자를 줄이고 두 줄로 보여 준다.
  const nameLength = charLength(step.name);
  const nameSize = nameLength > 14 ? ' is-xlong' : nameLength > 8 ? ' is-long' : '';
  const cycles = seq.cycle_count >= 2;
  const setsLeft = seq.set_count - step.set;

  const edit = () => {
    useEditor.getState().begin(timer, false);
    nav.push({ name: 'edit' });
  };

  return (
    <div
      className={`screen tm ${tone}${running ? ' is-running' : ''}${paused ? ' is-paused' : ''}`}
    >
      <header className="tm-top">
        <div className="tm-top-row">
          {/* AbandonTimer: 확인 없이 나가고 진행을 버린다 */}
          <button type="button" className="tm-top-btn" aria-label="닫기" onClick={nav.pop}>
            <Icon name="close" />
          </button>
          <h1>{timer.name}</h1>
          <button type="button" className="tm-top-btn" aria-label="편집" disabled={!idle} onClick={edit}>
            <Icon name="pencil" size={20} />
          </button>
        </div>
      </header>

      <div className="tm-body">
        <div className={`tm-total${totalClock.length > 5 ? ' is-long' : ''}`}>
          <span className="tm-total-label">전체 남은 시간</span>
          <span className="tm-total-nums">
            <Digits className="tm-total-left" text={formatClock(view.total_remaining_sec)} />
            <span className="tm-total-all">/ {totalClock}</span>
          </span>
        </div>
        <div className="tm-bar">
          {!idle && <i style={{ width: `${Math.min(100, progress * 100)}%`, minWidth: 5 }} />}
        </div>

        {finished ? (
          <div className="tm-center">
            <div className="tm-done-mark">
              <Icon name="check" size={64} strokeWidth={2.4} />
            </div>
            <h2 className="tm-done-title">운동 완료!</h2>
            <p className="tm-done-body">
              수고했어요. 전체 {withObjectParticle(totalClock)} 끝까지 마쳤어요.
            </p>
            <p className="tm-done-hint">알림이 끝나면 대기 상태로 돌아와요</p>
          </div>
        ) : (
          <div className="tm-center">
            {paused && (
              <div className="tm-paused">
                <Icon name="pause" size={14} />
                일시정지
              </div>
            )}
            <div className={`tm-name${nameSize}`}>{step.name}</div>
            <Digits className="tm-digits" text={formatClock(view.step_remaining_sec)} />
            <div className="tm-next">
              {next ? (
                <>
                  <small>다음</small>
                  <span>{next}</span>
                </>
              ) : (
                <span>마지막 구간</span>
              )}
            </div>
          </div>
        )}

        <div className="tm-stats">
          <div className="tm-stat">
            <span>라운드</span>
            <b>
              {step.round} / {seq.round_count}
            </b>
          </div>
          <div className="tm-stat">
            <span>세트</span>
            <b>
              {step.set} / {seq.set_count}
            </b>
            {!cycles && !finished && setsLeft > 0 && <em>{setsLeft}세트 남음</em>}
          </div>
          {cycles && (
            <div className="tm-stat">
              <span>사이클</span>
              <b>
                {step.cycle} / {seq.cycle_count}
              </b>
            </div>
          )}
        </div>

        {finished ? (
          <div className="tm-controls is-empty" />
        ) : (
          <div className="tm-controls">
            <button type="button" className="tm-side" disabled={idle} onClick={run.reset}>
              <i>
                <Icon name="reset" />
              </i>
              <span>초기화</span>
            </button>
            {running ? (
              <button type="button" className="tm-main" onClick={run.pause}>
                <Icon name="pause" size={22} />
                일시정지
              </button>
            ) : (
              <button type="button" className="tm-main" onClick={idle ? run.start : run.resume}>
                <Icon name="play" size={22} />
                {idle ? '시작' : '재개'}
              </button>
            )}
            <button type="button" className="tm-side" disabled={!running} onClick={run.skip}>
              <i>
                <Icon name="skip" />
              </i>
              <span>건너뛰기</span>
            </button>
          </div>
        )}
      </div>

      {run.notice && (
        <button type="button" className="tm-notice" onClick={run.dismissNotice}>
          다른 앱을 쓰는 동안에는 알림이 오지 않습니다
        </button>
      )}

      {run.awayMs !== null && view.awaiting_hidden_choice && (
        <HiddenReturnDialog
          awayMs={run.awayMs}
          onResumeFromHidden={run.resumeFromHidden}
          onApplyElapsed={run.applyElapsed}
        />
      )}
    </div>
  );
}
