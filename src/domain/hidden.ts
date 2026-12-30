// iPhone 웹앱의 돌아옴 선택(SCR-TMR-07, CLAUDE.md 5.5)에 쓰는 값.
// 둘 다 사용자 확인 전인 제안이라 여기 값만 바꾸면 되게 둔다.

/** 화면이 가려진 시간이 이보다 짧으면 묻지 않고 지난 시간을 반영한다 */
export const HIDDEN_PROMPT_MIN_MS = 3000;

/** 스톱워치의 측정 중에도 돌아옴 선택 팝업을 쓴다 */
export const STOPWATCH_USES_HIDDEN_PROMPT = true;

/** 화면이 가려진 순간의 기록 */
export type HiddenMark = { at: number; elapsed_ms: number };
