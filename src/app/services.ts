import Dexie from 'dexie';
import type { SoundPlayer } from '../infra/audio/types';
import { createWebSoundPlayer } from '../infra/audio/web';
import { AppDb } from '../infra/db/db';
import { DexieProfileRepository } from '../infra/db/profileRepository';
import { DexieTimerRepository } from '../infra/db/timerRepository';
import type { Platform } from '../infra/platform/types';
import { createWebPlatform } from '../infra/platform/web';
import type { ProfileRepository } from '../domain/profile/repository';
import type { TimerRepository } from '../domain/timer/repository';

// 앱이 쓰는 저장소와 플랫폼 기능을 한곳에서 만든다.
// 화면은 여기서 내주는 인터페이스만 쓴다. Android 구현은 M5에서 여기서 고른다.

const db = new AppDb();

export const timerRepository: TimerRepository = new DexieTimerRepository(db);
export const profileRepository: ProfileRepository = new DexieProfileRepository(db);
export const platform: Platform = createWebPlatform();
export const soundPlayer: SoundPlayer = createWebSoundPlayer();

// M0 확인 화면이 쓰던 임시 저장소를 지운다. 타이머와 프로필 저장소와는 별개다.
void Dexie.delete('m0-check').catch(() => {});
