import { useRef, type PointerEvent, type ReactNode } from 'react';
import { useBackHandler } from '../../app/nav';
import './overlay.css';

type Props = {
  title: string;
  description?: string;
  onClose(): void;
  children: ReactNode;
};

/** 아래에서 올라오는 시트. 바깥을 누르거나 위쪽을 잡고 아래로 내리면 닫힌다 */
export function BottomSheet({ title, description, onClose, children }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; dy: number } | null>(null);

  useBackHandler(() => {
    onClose();
    return true;
  });

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { startY: e.clientY, dy: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = sheetRef.current;
    if (!d || !el) return;
    d.dy = Math.max(0, e.clientY - d.startY);
    el.style.transition = 'none';
    el.style.transform = `translateY(${d.dy}px)`;
  };
  const onPointerEnd = () => {
    const d = drag.current;
    const el = sheetRef.current;
    drag.current = null;
    if (!d || !el) return;
    if (d.dy > 80) {
      onClose();
      return;
    }
    el.style.transition = 'transform 0.18s ease-out';
    el.style.transform = '';
  };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-label={title}>
        <div
          className="sheet-grip"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <h2 className="sheet-title">{title}</h2>
          {description && <p className="sheet-desc">{description}</p>}
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}
