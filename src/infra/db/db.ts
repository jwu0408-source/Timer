import Dexie, { type Table } from 'dexie';
import type { Profile } from '../../domain/profile/profile';
import type { Timer } from '../../domain/timer/types';

// 기기 저장소 (IndexedDB). 저장하는 것은 타이머와 프로필뿐이다.
// 타이머 한 건 안에 구간과 알림음 설정을 함께 담는다.
//
// 구조를 바꿀 때 (NFR-06: 새 버전을 덮어 설치해도 데이터가 남아야 한다)
//   1. 아래 version(1)은 그대로 두고 version(2)를 새로 더한다.
//   2. 기존 데이터를 새 구조로 옮기는 .upgrade(tx => ...)를 함께 쓴다.
//   3. 옛 구조의 데이터로 시작해 새 버전으로 여는 테스트를 더한다.

export const DB_NAME = 'workout-timer';

export class AppDb extends Dexie {
  timers!: Table<Timer, string>;
  profile!: Table<Profile, number>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      timers: 'id',
      profile: 'id',
    });
  }
}
