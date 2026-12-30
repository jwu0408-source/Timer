import type { Timer } from './types';

/** 타이머 저장소. 화면과 도메인은 이 인터페이스만 알고, 구현은 infra/db에 있다 */
export interface TimerRepository {
  /** 목록 순서(최근에 쓴 순서)로 모두 가져온다 */
  list(): Promise<Timer[]>;
  get(id: string): Promise<Timer | undefined>;
  /**
   * SaveTimer: 타이머, 구간, 알림음 설정을 한 번에 저장한다.
   * 값이 잘못됐거나 종류를 바꾸려 하면 아무것도 바꾸지 않고 오류를 던진다.
   */
  save(timer: Timer): Promise<Timer>;
  /** DeleteTimer: 완전 삭제. 구간과 알림음 설정도 함께 지워진다 */
  delete(id: string): Promise<void>;
  /** 시작을 누른 시각을 적는다 (목록 정렬에 쓴다) */
  markUsed(id: string, at?: Date): Promise<void>;
}
