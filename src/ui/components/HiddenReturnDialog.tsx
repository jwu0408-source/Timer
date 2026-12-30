import { Dialog } from './Dialog';

/** 자리를 비운 시간을 읽기 쉬운 말로, 조사까지 붙여서: "10초가", "1분 20초가", "2분이" */
export function awayText(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  if (s < 60) return `${s}초가`;
  const m = Math.floor(s / 60);
  return s % 60 === 0 ? `${m}분이` : `${m}분 ${s % 60}초가`;
}

/**
 * SCR-TMR-07 돌아옴 선택. iPhone 웹앱에서 진행 중에 화면을 떠났다가 돌아왔을 때 묻는다 (CLAUDE.md 5.5).
 * 둘 중 하나를 골라야 닫힌다. 팝업 밖을 눌러도 닫히지 않는다.
 */
export function HiddenReturnDialog(props: {
  awayMs: number;
  onResumeFromHidden(): void;
  onApplyElapsed(): void;
}) {
  return (
    <Dialog
      title={`자리를 비운 동안 ${awayText(props.awayMs)} 지났어요. 어떻게 할까요?`}
      stacked
      actions={
        <>
          <button type="button" className="btn is-primary" onClick={props.onResumeFromHidden}>
            멈춘 곳부터 이어 하기
          </button>
          <button type="button" className="btn" onClick={props.onApplyElapsed}>
            지난 시간 반영하기
          </button>
        </>
      }
    />
  );
}
