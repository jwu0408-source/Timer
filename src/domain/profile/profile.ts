import { charLength } from '../timer/validate';

// 프로필 (CLAUDE.md 6장, 7.8). 기기마다 한 줄만 있다.

export type Profile = {
  id: 1;
  name: string; // 0~10자
  name_prompted: boolean; // 이름을 이미 물었는지
  updated_at: string;
};

export const PROFILE_NAME_MAX = 10;
export const PROFILE_NAME_TOO_LONG = '이름은 10자까지 넣을 수 있습니다';

/** 처음 설치했을 때의 프로필 */
export function defaultProfile(now: Date = new Date()): Profile {
  return { id: 1, name: '', name_prompted: false, updated_at: now.toISOString() };
}

/** 이름 검사. 문제가 없으면 null, 있으면 보여 줄 문구 */
export function validateProfileName(name: string): string | null {
  return charLength(name.trim()) > PROFILE_NAME_MAX ? PROFILE_NAME_TOO_LONG : null;
}

/** 첫 화면 제목 */
export function profileTitle(profile: Pick<Profile, 'name'>): string {
  const name = profile.name.trim();
  return name === '' ? '나의 타이머' : `${name}의 타이머`;
}
