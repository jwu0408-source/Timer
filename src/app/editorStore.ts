import { create } from 'zustand';
import * as edit from '../domain/timer/edit';
import type { Interval, SoundOptions, Timer, VoiceId } from '../domain/timer/types';
import { validateTimer, type TimerError } from '../domain/timer/validate';
import { useTimers } from './timersStore';

// 편집 중인 타이머 (SCR-TMR-03, SCR-SND-01). 저장을 누르기 전에는 기기 저장소를 건드리지 않는다.
// 액션 이름은 CLAUDE.md 7.3의 커맨드 이름이다.

type EditorState = {
  draft: Timer | null;
  isNew: boolean;
  /** 저장을 한 번 눌렀는지. 그때부터 모든 오류를 입력 아래에 보여 준다 */
  submitted: boolean;
  errors: TimerError[];

  begin(timer: Timer, isNew: boolean): void;
  renameTimer(name: string): void;
  setPrepare(change: { enabled?: boolean; sec?: number }): void;
  setWorkRest(change: { work_sec?: number; rest_sec?: number }): void;
  addInterval(): void;
  updateInterval(id: string, change: Partial<Omit<Interval, 'id'>>): void;
  reorderIntervals(from: number, to: number): void;
  removeInterval(id: string): void;
  setRepeat(change: { round_count?: number; set_count?: number; cycle_count?: number }): void;
  setCooldown(change: { enabled?: boolean; sec?: number }): void;
  /** SoundOptionChanged */
  soundOptionChanged(options: SoundOptions, voice: VoiceId, ticktock: boolean): void;
  /** SaveTimer. 값이 잘못됐으면 저장하지 않고 null을 돌려준다 */
  saveTimer(): Promise<Timer | null>;
};

export const useEditor = create<EditorState>((set, get) => {
  const apply = (fn: (t: Timer) => Timer) => {
    const { draft } = get();
    if (!draft) return;
    const next = fn(draft);
    set({ draft: next, errors: validateTimer(next) });
  };
  return {
    draft: null,
    isNew: false,
    submitted: false,
    errors: [],

    begin: (timer, isNew) =>
      set({ draft: timer, isNew, submitted: false, errors: validateTimer(timer) }),
    renameTimer: (name) => apply((t) => edit.renameTimer(t, name)),
    setPrepare: (change) => apply((t) => edit.setPrepare(t, change)),
    setWorkRest: (change) => apply((t) => edit.setWorkRest(t, change)),
    addInterval: () => apply(edit.addInterval),
    updateInterval: (id, change) => apply((t) => edit.updateInterval(t, id, change)),
    reorderIntervals: (from, to) => apply((t) => edit.reorderIntervals(t, from, to)),
    removeInterval: (id) => apply((t) => edit.removeInterval(t, id)),
    setRepeat: (change) => apply((t) => edit.setRepeat(t, change)),
    setCooldown: (change) => apply((t) => edit.setCooldown(t, change)),
    soundOptionChanged: (options, voice, ticktock) =>
      apply((t) => edit.setSoundOptions(t, options, voice, ticktock)),

    async saveTimer() {
      const { draft } = get();
      if (!draft) return null;
      const timer = edit.normalizeDraft(draft);
      const errors = validateTimer(timer);
      set({ draft: timer, errors, submitted: true });
      if (errors.length > 0) return null;
      return useTimers.getState().saveTimer(timer);
    },
  };
});
