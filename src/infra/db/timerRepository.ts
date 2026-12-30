import { sanitizeSoundOptions, voiceOf } from '../../domain/sound/sounds';
import { sortTimersForList } from '../../domain/timer/defaults';
import type { TimerRepository } from '../../domain/timer/repository';
import type { Timer } from '../../domain/timer/types';
import { assertValidTimer } from '../../domain/timer/validate';
import type { AppDb } from './db';

/**
 * 저장된 값을 앱이 쓰는 모양으로 맞춘다. 앱에서 빠진 사운드는 기본 알림으로 돌아간다.
 * 목소리와 째깍 소리를 고르기 전에 저장한 타이머는 그대로 두고 여성, 켜짐으로 읽는다
 * (저장된 내용은 고치지 않는다).
 */
function fromStored(t: Timer): Timer {
  return {
    ...t,
    sound_options: sanitizeSoundOptions(t.sound_options),
    voice: voiceOf(t.voice),
    ticktock: t.ticktock !== false,
  };
}

export class DexieTimerRepository implements TimerRepository {
  constructor(private readonly db: AppDb) {}

  async list(): Promise<Timer[]> {
    return sortTimersForList((await this.db.timers.toArray()).map(fromStored));
  }

  async get(id: string): Promise<Timer | undefined> {
    const t = await this.db.timers.get(id);
    return t && fromStored(t);
  }

  async save(timer: Timer): Promise<Timer> {
    assertValidTimer(timer);
    // 한 트랜잭션 안에서 읽고 쓴다. 중간에 실패하면 아무것도 바뀌지 않는다.
    return this.db.transaction('rw', this.db.timers, async () => {
      const existing = await this.db.timers.get(timer.id);
      if (existing && existing.type !== timer.type) {
        throw new Error('타이머 종류는 바꿀 수 없습니다');
      }
      const now = new Date().toISOString();
      const saved: Timer = {
        id: timer.id,
        name: timer.name.trim(),
        type: timer.type,
        prepare_enabled: timer.prepare_enabled,
        prepare_sec: timer.prepare_sec,
        round_count: timer.round_count,
        set_count: timer.set_count,
        cycle_count: timer.cycle_count,
        cooldown_enabled: timer.cooldown_enabled,
        cooldown_sec: timer.cooldown_sec,
        intervals: timer.intervals.map((iv) => ({
          id: iv.id,
          name: iv.name.trim(),
          type: iv.type,
          duration_sec: iv.duration_sec,
        })),
        sound_options: sanitizeSoundOptions(timer.sound_options),
        voice: voiceOf(timer.voice),
        ticktock: timer.ticktock !== false,
        last_used_at: existing ? existing.last_used_at : timer.last_used_at,
        created_at: existing ? existing.created_at : timer.created_at,
        updated_at: now,
      };
      await this.db.timers.put(saved);
      return saved;
    });
  }

  async delete(id: string): Promise<void> {
    await this.db.timers.delete(id);
  }

  async markUsed(id: string, at: Date = new Date()): Promise<void> {
    await this.db.timers.update(id, { last_used_at: at.toISOString() });
  }
}
