import { create } from 'zustand';
import { defaultProfile, type Profile } from '../domain/profile/profile';
import type { Timer } from '../domain/timer/types';
import { profileRepository, timerRepository } from './services';

// 저장된 타이머 목록과 프로필. 기기 저장소의 내용을 화면에 보여 주기 위한 사본이다.

type TimersState = {
  ready: boolean;
  timers: Timer[];
  profile: Profile;
  load(): Promise<void>;
  /** SaveTimer / TimerSaved */
  saveTimer(timer: Timer): Promise<Timer>;
  /** DeleteTimer */
  deleteTimer(id: string): Promise<void>;
  /** 시작을 누른 시각을 적는다 */
  markUsed(id: string): Promise<void>;
  /** SetProfileName */
  setProfileName(name: string): Promise<void>;
  /** 이름 입력을 건너뛴다. 다시 묻지 않는다 */
  skipProfileName(): Promise<void>;
};

export const useTimers = create<TimersState>((set) => {
  const refresh = async () => set({ timers: await timerRepository.list() });
  return {
    ready: false,
    timers: [],
    profile: defaultProfile(),
    async load() {
      const [timers, profile] = await Promise.all([
        timerRepository.list(),
        profileRepository.get(),
      ]);
      set({ ready: true, timers, profile });
    },
    async saveTimer(timer) {
      const saved = await timerRepository.save(timer);
      await refresh();
      return saved;
    },
    async deleteTimer(id) {
      await timerRepository.delete(id);
      await refresh();
    },
    async markUsed(id) {
      await timerRepository.markUsed(id);
      await refresh();
    },
    async setProfileName(name) {
      set({ profile: await profileRepository.setName(name) });
    },
    async skipProfileName() {
      set({ profile: await profileRepository.markPrompted() });
    },
  };
});
