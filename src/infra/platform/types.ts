// 플랫폼 기능의 인터페이스 (CLAUDE.md 4장). 화면은 어느 플랫폼인지 모른다.
// 웹 구현은 web.ts에 있고, Android 구현은 M5에서 더한다.

/** 화면에서 가려졌을 때의 동작 */
export type BackgroundMode =
  /** iPhone 웹앱: 가려지면 멈추고, 돌아오면 이어 하기 팝업으로 묻는다 (5.5) */
  | 'ASK_ON_RETURN'
  /** Android 앱: 백그라운드에서 계속 진행하고, 돌아오면 위치만 다시 맞춘다 */
  | 'KEEP_RUNNING';

export interface Platform {
  readonly backgroundMode: BackgroundMode;

  /** 화면 켜짐 유지. 진행 중에만 켠다 (FR-18) */
  setKeepAwake(on: boolean): void;

  /** 화면이 가려지거나 다시 보일 때 알려 준다. 돌려준 함수를 부르면 그만 듣는다 */
  onVisibilityChange(listener: (hidden: boolean) => void): () => void;

  /** 진동. 지원하지 않는 기기에서는 아무 일도 하지 않는다 */
  vibrate(pattern: number | number[]): void;

  /** 기기의 뒤로 가기 키(Android)와 PC의 Esc 키 */
  onBackKey(listener: () => void): () => void;

  /** 전화가 왔을 때 (Android만). 웹에서는 부르지 않는다 (FR-14) */
  onIncomingCall(listener: () => void): () => void;

  /** 첫 타이머를 시작할 때 알림 권한을 묻는다. 거부당했으면 false */
  requestNotificationPermission(): Promise<boolean>;

  /** 기기에 데이터를 오래 보관해 달라고 요청한다 (iPhone 웹앱) */
  requestPersistentStorage(): Promise<boolean>;

  /** 첫 화면에서 뒤로 가면 앱을 나간다 (Android만) */
  exitApp(): void;
}
