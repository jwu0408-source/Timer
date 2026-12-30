import { useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useEditor } from '../../app/editorStore';
import { handleBack, useNav } from '../../app/nav';
import { cooldownApplies } from '../../domain/timer/edit';
import { totalDurationSec } from '../../domain/timer/sequence';
import {
  INTERVAL_TYPE_NAMES,
  LIMITS,
  TIMER_TYPE_NAMES,
  type Interval,
} from '../../domain/timer/types';
import { charLength, type TimerError } from '../../domain/timer/validate';
import { Icon } from '../components/Icon';
import { CountWheelSheet, TimeWheelSheet } from '../components/WheelSheets';
import { formatClock } from '../format';
import './TimerEditScreen.css';

type Wheel =
  | { kind: 'time'; title: string; value: number; apply(value: number): void }
  | { kind: 'count'; title: string; unit: string; value: number; apply(value: number): void };

const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** SCR-TMR-03 타이머 편집. 새로 만들 때와 고칠 때 같은 화면이다 */
export function TimerEditScreen() {
  const draft = useEditor((s) => s.draft);
  const isNew = useEditor((s) => s.isNew);
  const submitted = useEditor((s) => s.submitted);
  const errors = useEditor((s) => s.errors);
  const ed = useEditor.getState();
  const nav = useNav.getState();

  const [wheel, setWheel] = useState<Wheel | null>(null);
  const [options, setOptions] = useState(
    () => !!draft && (draft.cycle_count > 1 || Object.keys(draft.sound_options).length > 0 || draft.voice !== 'female'),
  );
  const [saveFailed, setSaveFailed] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor));

  if (!draft) return null;
  const custom = draft.type === 'CUSTOM';

  /** 그 입력 아래에 보여 줄 오류 문구. 시간과 글자 수 오류는 바로, 나머지는 저장을 누른 뒤에 보여 준다 */
  const errorOf = (field: string): string | null => {
    const e: TimerError | undefined = errors.find((x) => x.field === field);
    if (!e) return null;
    const immediate = e.code === 'DURATION_RANGE' || e.code.endsWith('TOO_LONG');
    return submitted || immediate ? e.message : null;
  };

  const save = async () => {
    setSaveFailed(false);
    try {
      const saved = await ed.saveTimer();
      if (!saved) {
        // 첫 오류가 보이게 옮긴다.
        requestAnimationFrame(() =>
          document
            .querySelector('.edit-body .is-error')
            ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
        );
        return;
      }
      // 새 타이머는 목록으로, 기존 타이머는 타이머 화면(대기)으로 돌아간다.
      if (isNew) nav.home();
      else nav.pop();
    } catch {
      setSaveFailed(true);
    }
  };

  const timeWheel = (title: string, value: number, apply: (v: number) => void) =>
    setWheel({ kind: 'time', title, value, apply });
  const countWheel = (title: string, unit: string, value: number, apply: (v: number) => void) =>
    setWheel({ kind: 'count', title, unit, value, apply });

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = draft.intervals.findIndex((iv) => iv.id === active.id);
    const to = draft.intervals.findIndex((iv) => iv.id === over.id);
    ed.reorderIntervals(from, to);
  };

  const nameError = errorOf('name');
  const prepareError = draft.prepare_enabled ? errorOf('prepare_sec') : null;
  const showCooldown = cooldownApplies(draft);
  const cooldownError = showCooldown && draft.cooldown_enabled ? errorOf('cooldown_sec') : null;
  const changedSounds = Object.keys(draft.sound_options).length;
  const [work, rest] = draft.intervals;
  const totalClock = formatClock(totalDurationSec(draft));

  return (
    <div className="screen">
      <header className="topbar">
        <button type="button" className="topbar-back" aria-label="뒤로" onClick={handleBack}>
          <Icon name="back" />
        </button>
        <h1 className="topbar-title">{TIMER_TYPE_NAMES[draft.type]} 타이머</h1>
        <button type="button" className="topbar-save" onClick={() => void save()}>
          저장
        </button>
      </header>

      <div className="edit-body">
        <p className="edit-label">이름</p>
        <label className={`field${nameError ? ' is-error' : ''}`}>
          <input
            type="text"
            value={draft.name}
            placeholder="타이머 이름"
            aria-label="타이머 이름"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            onChange={(e) => ed.renameTimer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
            }}
          />
          <span>
            {charLength(draft.name.trim())}/{LIMITS.NAME_MAX}
          </span>
        </label>
        {nameError && <p className="edit-error is-below">{nameError}</p>}

        <div className="edit-stack" style={{ marginTop: 12 }}>
          <div className="row">
            <div className="row-text">
              <b>준비</b>
              {prepareError ? (
                <span className="edit-error">{prepareError}</span>
              ) : (
                <span>시작하기 전에 들어가는 시간</span>
              )}
            </div>
            {draft.prepare_enabled && (
              <button
                type="button"
                className={`chip${prepareError ? ' is-error' : ''}`}
                aria-label="준비 시간"
                onClick={() =>
                  timeWheel('준비 시간', draft.prepare_sec, (sec) => ed.setPrepare({ sec }))
                }
              >
                {formatClock(draft.prepare_sec)}
              </button>
            )}
            <Toggle
              label="준비"
              on={draft.prepare_enabled}
              onChange={(enabled) => ed.setPrepare({ enabled })}
            />
          </div>
        </div>

        {custom ? (
          <>
            <div className="edit-section">
              <h3>한 라운드의 구간</h3>
              <p>위에서 아래 순서로 진행돼요</p>
            </div>
            <div className="edit-stack is-tight">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                modifiers={[verticalOnly]}
                onDragEnd={onDragEnd}
              >
                <SortableContext
                  items={draft.intervals.map((iv) => iv.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {draft.intervals.map((iv, i) => (
                    <IntervalRow
                      key={iv.id}
                      interval={iv}
                      canRemove={draft.intervals.length > 1}
                      nameError={errorOf(`intervals.${i}.name`)}
                      timeError={errorOf(`intervals.${i}.duration_sec`)}
                      onOpenTime={() =>
                        timeWheel(
                          iv.name.trim() === '' ? '구간 시간' : `${iv.name.trim()} 시간`,
                          iv.duration_sec,
                          (duration_sec) => ed.updateInterval(iv.id, { duration_sec }),
                        )
                      }
                    />
                  ))}
                </SortableContext>
              </DndContext>
              <button type="button" className="iv-add" onClick={ed.addInterval}>
                <Icon name="plus" size={20} strokeWidth={2.4} />
                구간 추가
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="edit-section">
              <h3>한 라운드</h3>
              <p>운동 한 번과 휴식 한 번</p>
            </div>
            <div className="edit-stack">
              <WorkRestRow
                title="운동 시간"
                error={errorOf('intervals.0.duration_sec')}
                value={work.duration_sec}
                onOpen={() =>
                  timeWheel('운동 시간', work.duration_sec, (work_sec) => ed.setWorkRest({ work_sec }))
                }
              />
              <WorkRestRow
                title="휴식 시간"
                rest
                error={errorOf('intervals.1.duration_sec')}
                value={rest.duration_sec}
                onOpen={() =>
                  timeWheel('휴식 시간', rest.duration_sec, (rest_sec) => ed.setWorkRest({ rest_sec }))
                }
              />
            </div>
          </>
        )}

        <div className="edit-section">
          <h3>반복</h3>
        </div>
        <div className="edit-stack">
          <CountRow
            title="라운드 수"
            sub="1세트에 들어가는 라운드"
            value={draft.round_count}
            error={errorOf('round_count')}
            onOpen={() =>
              countWheel('라운드 수', '라운드', draft.round_count, (round_count) =>
                ed.setRepeat({ round_count }),
              )
            }
          />
          <CountRow
            title="세트 수"
            sub="1사이클에 들어가는 세트"
            value={draft.set_count}
            error={errorOf('set_count')}
            onOpen={() =>
              countWheel('세트 수', '세트', draft.set_count, (set_count) => ed.setRepeat({ set_count }))
            }
          />
          {showCooldown && (
            <div className="row">
              <div className="row-text">
                <b>쿨다운</b>
                {cooldownError ? (
                  <span className="edit-error">{cooldownError}</span>
                ) : (
                  <span>세트와 세트 사이에 쉬는 시간</span>
                )}
              </div>
              {draft.cooldown_enabled && (
                <button
                  type="button"
                  className={`chip${cooldownError ? ' is-error' : ''}`}
                  aria-label="쿨다운 시간"
                  onClick={() =>
                    timeWheel('쿨다운 시간', draft.cooldown_sec, (sec) => ed.setCooldown({ sec }))
                  }
                >
                  {formatClock(draft.cooldown_sec)}
                </button>
              )}
              <Toggle
                label="쿨다운"
                on={draft.cooldown_enabled}
                onChange={(enabled) => ed.setCooldown({ enabled })}
              />
            </div>
          )}
        </div>

        <button
          type="button"
          className="edit-options"
          aria-expanded={options}
          onClick={() => setOptions((v) => !v)}
        >
          옵션
          <Icon name={options ? 'chevron-up' : 'chevron-down'} />
        </button>
        {options && (
          <div className="edit-stack">
            <CountRow
              title="사이클 수"
              sub="세트 묶음을 통째로 반복하는 횟수"
              value={draft.cycle_count}
              error={errorOf('cycle_count')}
              onOpen={() =>
                countWheel('사이클 수', '사이클', draft.cycle_count, (cycle_count) =>
                  ed.setRepeat({ cycle_count }),
                )
              }
            />
            <button type="button" className="row" onClick={() => nav.push({ name: 'sound' })}>
              <div className="row-text">
                <b>알림음</b>
                <span>준비, 운동, 휴식, 라운드, 사이클</span>
              </div>
              <span className={`row-value${changedSounds > 0 ? ' is-changed' : ''}`}>
                {changedSounds > 0 ? `${changedSounds}개 바꿈` : '기본 알림'}
                {draft.voice === 'male' ? ' · 남성' : ''}
              </span>
              <Icon name="chevron-right" />
            </button>
          </div>
        )}
      </div>

      <footer className="edit-foot">
        <span>전체 소요 시간</span>
        {saveFailed ? (
          <p className="edit-error">저장하지 못했어요. 다시 눌러 주세요.</p>
        ) : (
          <b className={totalClock.length > 5 ? 'is-long' : undefined}>{totalClock}</b>
        )}
      </footer>

      {wheel?.kind === 'time' && (
        <TimeWheelSheet
          title={wheel.title}
          value={wheel.value}
          onClose={() => setWheel(null)}
          onConfirm={(v) => {
            wheel.apply(v);
            setWheel(null);
          }}
        />
      )}
      {wheel?.kind === 'count' && (
        <CountWheelSheet
          title={wheel.title}
          unit={wheel.unit}
          value={wheel.value}
          onClose={() => setWheel(null)}
          onConfirm={(v) => {
            wheel.apply(v);
            setWheel(null);
          }}
        />
      )}
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange(on: boolean): void }) {
  return (
    <button
      type="button"
      className="toggle"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
    />
  );
}

function WorkRestRow(props: {
  title: string;
  rest?: boolean;
  value: number;
  error: string | null;
  onOpen(): void;
}) {
  return (
    <div className="row">
      <div className="row-text">
        <b>
          <i className={props.rest ? 'is-rest' : undefined} />
          {props.title}
        </b>
        {props.error && <span className="edit-error">{props.error}</span>}
      </div>
      <button
        type="button"
        className={`chip${props.error ? ' is-error' : ''}`}
        aria-label={props.title}
        onClick={props.onOpen}
      >
        {formatClock(props.value)}
      </button>
    </div>
  );
}

function CountRow(props: {
  title: string;
  sub: string;
  value: number;
  error: string | null;
  onOpen(): void;
}) {
  return (
    <div className="row">
      <div className="row-text">
        <b>{props.title}</b>
        {props.error ? <span className="edit-error">{props.error}</span> : <span>{props.sub}</span>}
      </div>
      <button
        type="button"
        className={`chip${props.error ? ' is-error' : ''}`}
        aria-label={props.title}
        onClick={props.onOpen}
      >
        {props.value}
      </button>
    </div>
  );
}

function IntervalRow(props: {
  interval: Interval;
  canRemove: boolean;
  nameError: string | null;
  timeError: string | null;
  onOpenTime(): void;
}) {
  const { interval: iv } = props;
  const ed = useEditor.getState();
  const sortable = useSortable({ id: iv.id });
  const y = sortable.transform?.y ?? 0;
  const error = props.nameError ?? props.timeError;
  return (
    <div
      ref={sortable.setNodeRef}
      className={`ivrow${sortable.isDragging ? ' is-dragging' : ''}`}
      style={{
        transform: y ? `translate3d(0, ${y}px, 0)` : undefined,
        transition: sortable.transition,
      }}
    >
      <div className="ivrow-main">
        <button
          type="button"
          className="ivrow-handle"
          ref={sortable.setActivatorNodeRef}
          {...sortable.attributes}
          {...sortable.listeners}
          aria-label={`${iv.name} 순서 바꾸기`}
        >
          <Icon name="handle" />
        </button>
        <button
          type="button"
          className={`ivrow-tag${iv.type === 'REST' ? ' is-rest' : ''}`}
          aria-label={`종류: ${INTERVAL_TYPE_NAMES[iv.type]}. 누르면 바뀝니다`}
          onClick={() => ed.updateInterval(iv.id, { type: iv.type === 'WORK' ? 'REST' : 'WORK' })}
        >
          {INTERVAL_TYPE_NAMES[iv.type]}
        </button>
        <input
          type="text"
          className={`ivrow-name${props.nameError ? ' is-error' : ''}`}
          value={iv.name}
          placeholder="구간 이름"
          aria-label="구간 이름"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          onChange={(e) => ed.updateInterval(iv.id, { name: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
          }}
        />
        <button
          type="button"
          className={`chip${props.timeError ? ' is-error' : ''}`}
          aria-label={`${iv.name} 시간`}
          onClick={props.onOpenTime}
        >
          {formatClock(iv.duration_sec)}
        </button>
        <button
          type="button"
          className="ivrow-remove"
          aria-label={`${iv.name} 삭제`}
          disabled={!props.canRemove}
          onClick={() => ed.removeInterval(iv.id)}
        >
          <Icon name="close" size={20} />
        </button>
      </div>
      {error && <p className="edit-error is-error">{error}</p>}
    </div>
  );
}
