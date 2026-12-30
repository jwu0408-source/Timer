import { useState } from 'react';
import { useEditor } from '../../app/editorStore';
import { useNav } from '../../app/nav';
import { useTimers } from '../../app/timersStore';
import {
  PROFILE_NAME_MAX,
  profileTitle,
  validateProfileName,
} from '../../domain/profile/profile';
import { draftTimer } from '../../domain/timer/defaults';
import { TIMER_TYPE_NAMES, type Timer, type TimerType } from '../../domain/timer/types';
import { charLength } from '../../domain/timer/validate';
import { BottomSheet } from '../components/BottomSheet';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { timerSummary, timerTotalClock, withObjectParticle } from '../format';
import './TimerListScreen.css';

/** SCR-TMR-01 타이머 목록. 앱을 열면 보이는 첫 화면 */
export function TimerListScreen() {
  const timers = useTimers((s) => s.timers);
  const profile = useTimers((s) => s.profile);
  const deleteTimer = useTimers((s) => s.deleteTimer);
  const push = useNav((s) => s.push);

  const [typeSheet, setTypeSheet] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Timer | null>(null);
  const [renaming, setRenaming] = useState(false);

  // 이름을 아직 묻지 않았으면 목록 위에 한 번 뜬다 (FR-25).
  const nameDialog = renaming ? 'change' : !profile.name_prompted ? 'first' : null;

  const chooseType = (type: TimerType | 'STOPWATCH') => {
    setTypeSheet(false);
    if (type === 'STOPWATCH') {
      push({ name: 'stopwatch' });
      return;
    }
    // DraftTimer: 기본값을 채운 저장 전 타이머로 편집 화면을 연다.
    useEditor.getState().begin(draftTimer(type), true);
    push({ name: 'edit' });
  };

  return (
    <div className="screen">
      <header className="list-head">
        <button type="button" className="list-title" onClick={() => setRenaming(true)}>
          <span>{profileTitle(profile)}</span>
          <Icon name="pencil" size={18} />
        </button>
        <p className="list-sub">
          {timers.length === 0 ? '저장한 타이머가 없어요' : `타이머 ${timers.length}개 · 최근에 쓴 순서`}
        </p>
      </header>

      <div className="list-body">
        {timers.length === 0 ? (
          <div className="list-empty">
            <h2>아직 타이머가 없어요</h2>
            <p>+ 버튼을 눌러 첫 타이머를 만드세요</p>
          </div>
        ) : (
          timers.map((t) => (
            <div
              key={t.id}
              className="tcard"
              role="button"
              tabIndex={0}
              onClick={() => push({ name: 'timer', timerId: t.id })}
            >
              <div className="tcard-main">
                <span className="tcard-tag">{TIMER_TYPE_NAMES[t.type]}</span>
                <div className="tcard-name">{t.name}</div>
                <div className="tcard-summary">{timerSummary(t)}</div>
              </div>
              <div className="tcard-total">
                <b>{timerTotalClock(t)}</b>
                <span>전체</span>
              </div>
              <button
                type="button"
                className="tcard-more"
                aria-label={`${t.name} 더보기`}
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuFor(t.id);
                }}
              >
                <Icon name="more" />
              </button>
              {menuFor === t.id && (
                <div className="tcard-menu" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuFor(null);
                      setDeleting(t);
                    }}
                  >
                    <Icon name="trash" size={20} />
                    삭제
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {menuFor && <div className="tcard-menu-catch" onClick={() => setMenuFor(null)} />}

      <button type="button" className="fab" aria-label="타이머 추가" onClick={() => setTypeSheet(true)}>
        <Icon name="plus" size={28} strokeWidth={2.4} />
      </button>

      {typeSheet && <TypeSheet onChoose={chooseType} onClose={() => setTypeSheet(false)} />}

      {deleting && (
        <Dialog
          title={`${withObjectParticle(deleting.name)} 삭제할까요?`}
          body="삭제하면 되돌릴 수 없어요. 이 타이머의 알림음 설정도 함께 지워져요."
          onDismiss={() => setDeleting(null)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setDeleting(null)}>
                취소
              </button>
              <button
                type="button"
                className="btn is-danger"
                onClick={() => {
                  const id = deleting.id;
                  setDeleting(null);
                  void deleteTimer(id);
                }}
              >
                삭제
              </button>
            </>
          }
        />
      )}

      {nameDialog && (
        <NameDialog key={nameDialog} mode={nameDialog} onClose={() => setRenaming(false)} />
      )}
    </div>
  );
}

const TYPE_ITEMS: { type: TimerType | 'STOPWATCH'; name: string; desc: string }[] = [
  { type: 'TABATA', name: '타바타', desc: '운동 20초, 휴식 10초처럼 짧은 라운드를 여러 번 반복' },
  { type: 'ROUND', name: '라운드', desc: '운동과 휴식 시간을 정해 반복' },
  { type: 'STOPWATCH', name: '스톱워치', desc: '걸린 시간을 재고 랩을 기록' },
  { type: 'CUSTOM', name: '커스텀', desc: '한 라운드 안에 구간을 여러 개 넣고 순서를 정함' },
];

/** SCR-TMR-02 종류 선택 */
function TypeSheet({
  onChoose,
  onClose,
}: {
  onChoose(type: TimerType | 'STOPWATCH'): void;
  onClose(): void;
}) {
  return (
    <BottomSheet title="어떤 타이머를 만들까요?" onClose={onClose}>
      <div className="type-list">
        {TYPE_ITEMS.map((it) => (
          <button key={it.type} type="button" className="type-item" onClick={() => onChoose(it.type)}>
            <div>
              <b>{it.name}</b>
              <span>{it.desc}</span>
            </div>
            <Icon name="chevron-right" />
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

/** SCR-USR-01 이름 입력. 처음 열 때와 제목을 눌렀을 때 */
function NameDialog({ mode, onClose }: { mode: 'first' | 'change'; onClose(): void }) {
  const profile = useTimers((s) => s.profile);
  const setProfileName = useTimers((s) => s.setProfileName);
  const skipProfileName = useTimers((s) => s.skipProfileName);
  const [name, setName] = useState(mode === 'change' ? profile.name : '');
  const error = validateProfileName(name);

  // 처음 열 때 건너뛰거나 뒤로 가면 이름을 비워 두고 다시 묻지 않는다.
  const dismiss = () => {
    if (mode === 'first') void skipProfileName();
    onClose();
  };
  const save = () => {
    if (error) return;
    void setProfileName(name).then(onClose);
  };

  return (
    <Dialog
      title="이름을 알려 주세요"
      body="첫 화면 제목에 쓰여요. 이름은 이 기기 안에만 저장돼요."
      onDismiss={dismiss}
      actions={
        <>
          <button type="button" className="btn" onClick={dismiss}>
            {mode === 'first' ? '건너뛰기' : '취소'}
          </button>
          <button type="button" className="btn is-primary" onClick={save} disabled={error !== null}>
            저장
          </button>
        </>
      }
    >
      <label className={`name-field${error ? ' is-error' : ''}`}>
        <input
          type="text"
          value={name}
          placeholder={`이름 (${PROFILE_NAME_MAX}자까지)`}
          aria-label="이름"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) save();
          }}
        />
        <span>
          {charLength(name.trim())}/{PROFILE_NAME_MAX}
        </span>
      </label>
      {error && <p className="name-error">{error}</p>}
    </Dialog>
  );
}
