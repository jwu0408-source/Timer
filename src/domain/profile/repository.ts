import type { Profile } from './profile';

/** 프로필 저장소. 구현은 infra/db에 있다 */
export interface ProfileRepository {
  /** 프로필을 가져온다. 처음이면 빈 프로필을 만들어 돌려준다 */
  get(): Promise<Profile>;
  /** SetProfileName: 이름을 저장하고 다시 묻지 않게 한다. 10자를 넘으면 오류를 던진다 */
  setName(name: string): Promise<Profile>;
  /** 건너뛰기: 이름은 그대로 두고 다시 묻지 않게 한다 */
  markPrompted(): Promise<Profile>;
}
