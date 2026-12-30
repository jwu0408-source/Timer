import { useEffect, useRef, type ReactNode } from 'react';
import { useBackHandler } from '../../app/nav';
import './overlay.css';

type Props = {
  title: string;
  body?: ReactNode;
  /** 바깥을 누르거나 뒤로 가면 부른다. 없으면 버튼으로만 닫는다 */
  onDismiss?: () => void;
  stacked?: boolean;
  actions: ReactNode;
  children?: ReactNode;
};

/** 화면 가운데의 팝업 */
export function Dialog({ title, body, onDismiss, stacked, actions, children }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useBackHandler(() => {
    onDismiss?.();
    return true;
  });

  // 키보드가 올라오면 보이는 영역의 가운데로 옮긴다 (iPhone은 키보드가 화면을 덮는다).
  useEffect(() => {
    const vv = window.visualViewport;
    const el = wrapRef.current;
    if (!vv || !el) return;
    const fit = () => {
      const covered = window.innerHeight - vv.height;
      el.style.height = covered > 80 ? `${vv.height}px` : '';
      el.style.top = covered > 80 ? `${vv.offsetTop}px` : '';
    };
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
    };
  }, []);

  return (
    <>
      <div className="scrim" onClick={onDismiss} />
      <div className="dialog-wrap" ref={wrapRef}>
        <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
          <h2 className="dialog-title">{title}</h2>
          {body && <p className="dialog-body">{body}</p>}
          {children}
          <div className={`dialog-actions${stacked ? ' is-stacked' : ''}`}>{actions}</div>
        </div>
      </div>
    </>
  );
}
