import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import './wheel.css';

const ITEM_H = 45; // wheel.css의 --item-h와 같아야 한다
const SETTLE_MS = 140;

type Props = {
  min: number;
  max: number;
  value: number;
  onChange(value: number): void;
  /** 끝에서 처음으로 이어지는 휠 (분, 초) */
  cyclic?: boolean;
  /** 두 자리로 맞춰 보여 준다 (00, 01, ...) */
  pad?: boolean;
  unit: string;
  wide?: boolean;
  label: string;
};

/** 위아래로 굴려 숫자 하나를 고르는 휠. 숫자를 직접 입력하는 방법은 없다 */
export function WheelPicker({ min, max, value, onChange, cyclic, pad, unit, wide, label }: Props) {
  const n = max - min + 1;
  // 이어지는 휠은 같은 목록을 여러 번 이어 붙이고, 멈추면 가운데 묶음으로 조용히 옮긴다.
  const copies = cyclic ? Math.max(5, Math.ceil(400 / n) | 1) : 1;
  const mid = Math.floor(copies / 2);
  const scrollRef = useRef<HTMLDivElement>(null);
  const current = useRef(-1);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const items = useMemo(() => {
    const out: string[] = [];
    for (let c = 0; c < copies; c++) {
      for (let v = min; v <= max; v++) out.push(pad ? String(v).padStart(2, '0') : String(v));
    }
    return out;
  }, [copies, min, max, pad]);

  /** 가운데에 온 칸을 표시한다. 바뀐 칸만 직접 고친다 */
  const mark = useCallback((idx: number) => {
    const el = scrollRef.current;
    if (!el || idx === current.current) return;
    const kids = el.children; // [pad, ...items, pad]
    const paint = (center: number, on: boolean) => {
      for (let d = -2; d <= 2; d++) {
        const node = kids[center + d + 1] as HTMLElement | undefined;
        if (!node || !node.classList.contains('wheel-item')) continue;
        if (on) node.dataset.d = String(d);
        else delete node.dataset.d;
      }
    };
    if (current.current >= 0) paint(current.current, false);
    paint(idx, true);
    current.current = idx;
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = mid * n + (Math.min(Math.max(value, min), max) - min);
    el.scrollTop = idx * ITEM_H;
    mark(idx);
    // 처음 한 번만 자리를 잡는다. 그 뒤로는 스크롤이 값을 정한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => clearTimeout(settle.current), []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_H)));
    if (idx !== current.current) {
      mark(idx);
      onChangeRef.current(min + (idx % n));
    }
    if (!cyclic) return;
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const at = Math.round(el.scrollTop / ITEM_H);
      const home = mid * n + (at % n);
      if (at !== home) {
        el.scrollTop = home * ITEM_H;
        mark(home);
      }
    }, SETTLE_MS);
  };

  const step = (by: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: (current.current + by) * ITEM_H, behavior: 'smooth' });
  };

  return (
    <div className={`wheel${wide ? ' is-wide' : ''}`}>
      <div className="wheel-box">{unit}</div>
      <div
        className="wheel-scroll"
        ref={scrollRef}
        onScroll={onScroll}
        role="spinbutton"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') step(-1);
          else if (e.key === 'ArrowDown') step(1);
          else return;
          e.preventDefault();
        }}
      >
        <div className="wheel-pad" />
        {items.map((text, i) => (
          <div
            key={i}
            className="wheel-item"
            onClick={() => scrollRef.current?.scrollTo({ top: i * ITEM_H, behavior: 'smooth' })}
          >
            {text}
          </div>
        ))}
        <div className="wheel-pad" />
      </div>
    </div>
  );
}
