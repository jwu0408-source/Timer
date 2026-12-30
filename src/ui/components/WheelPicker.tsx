import { useEffect, useRef, type RefObject } from 'react';
import './wheel.css';

// 위아래로 굴려 숫자 하나를 고르는 휠. 숫자를 직접 입력하는 방법은 없다.
//
// 브라우저의 스크롤에 기대지 않고 직접 움직인다.
//   - 손가락을 대고 있는 동안에는 손가락을 그대로 따라간다.
//   - 손을 떼면 그때의 속도만큼 관성으로 더 돌다가 서서히 느려져 숫자 한 칸에 정확히 멈춘다.
//   - 움직이는 동안에는 화면에 보이는 몇 칸만 transform으로 옮긴다. React 상태는 건드리지 않고,
//     멈췄을 때만 onChange로 값을 알린다.

const ITEM_H = 45; // 한 칸의 높이. wheel.css의 .wheel 높이(5칸)와 맞춘다
const POOL = 7; // 화면에 그리는 칸 수 (가운데와 위아래 3칸)
const HALF = (POOL - 1) / 2;

/** 관성이 줄어드는 빠르기(ms). 클수록 오래 돈다 */
const GLIDE_MS = 325;
/** 한 칸으로 붙을 때의 빠르기(ms) */
const SNAP_MS = 80;
/** 이보다 느리게 떼면 관성 없이 가까운 칸에 붙는다 (px/ms) */
const MIN_FLING = 0.08;
/** 속도 상한 (px/ms). 아무리 세게 튕겨도 끝없이 돌지 않게 한다 */
const MAX_FLING = 5;
/** 손을 떼기 직전 이만큼의 움직임으로 속도를 잰다 (ms) */
const VELOCITY_WINDOW_MS = 100;
/** 이만큼 움직이지 않고 떼면 누른 것으로 본다 (px) */
const TAP_SLOP = 6;

const mod = (a: number, n: number) => ((a % n) + n) % n;

type Props = {
  min: number;
  max: number;
  /** 처음 보여 줄 값 */
  value: number;
  /** 휠이 멈췄을 때만 부른다 */
  onChange(value: number): void;
  /**
   * 휠이 멈출 값. 손을 떼는 순간 정해진다.
   * 아직 도는 중에 확인을 눌러도 멈출 값으로 확정할 수 있게 시트가 읽어 간다.
   */
  targetRef?: RefObject<number>;
  /** 끝에서 처음으로 이어지는 휠 (분, 초) */
  cyclic?: boolean;
  /** 두 자리로 맞춰 보여 준다 (00, 01, ...) */
  pad?: boolean;
  unit: string;
  wide?: boolean;
  label: string;
};

export function WheelPicker(props: Props) {
  const { min, max, cyclic = false, pad = false, unit, wide = false, label } = props;
  const viewRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(props.onChange);
  onChangeRef.current = props.onChange;
  const targetRef = props.targetRef;
  const initial = useRef(Math.min(Math.max(props.value, min), max));

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cells = Array.from(view.querySelectorAll<HTMLElement>('.wheel-item'));
    const n = max - min + 1;
    const selShift = wide ? -24 : -9; // 가운데 숫자는 단위 글자의 자리를 비켜 준다
    const text = (v: number) => (pad ? String(v).padStart(2, '0') : String(v));
    const valueAt = (index: number) => min + mod(index, n);
    const clampIndex = (index: number) => (cyclic ? index : Math.min(n - 1, Math.max(0, index)));

    /** 지금 위치(px). 한 칸이 ITEM_H이고, 0이면 첫 값이 가운데에 있다 */
    let pos = (initial.current - min) * ITEM_H;
    let reported = initial.current;
    let raf = 0;

    const draw = () => {
      const center = Math.round(pos / ITEM_H);
      for (let k = -HALF; k <= HALF; k++) {
        const index = center + k;
        const cell = cells[mod(index, POOL)];
        if (!cyclic && (index < 0 || index >= n)) {
          cell.style.opacity = '0';
          continue;
        }
        const t = text(valueAt(index));
        if (cell.textContent !== t) cell.textContent = t;
        // 가운데에서 떨어진 칸 수. 가까울수록 크고, 한 칸 떨어진 숫자는 가운데 상자를 피해 조금 더 벌어진다.
        const off = (index * ITEM_H - pos) / ITEM_H;
        const d = Math.abs(off);
        const scale = d <= 1 ? 1 - 0.25 * d : d <= 2 ? 0.75 - 0.21 * (d - 1) : 0.54;
        const spread = (d <= 1 ? 10 * d : d <= 2 ? 10 * (2 - d) : 0) * Math.sign(off);
        const x = selShift * Math.max(0, 1 - d);
        cell.style.transform = `translate3d(${x}px, ${off * ITEM_H + spread}px, 0) scale(${scale})`;
        cell.style.opacity = String(d <= 2 ? 1 : Math.max(0, 1 - (d - 2) / 0.6));
        const tone = d < 0.5 ? '0' : d < 1.5 ? '1' : '2';
        if (cell.dataset.d !== tone) cell.dataset.d = tone;
      }
    };

    const setTarget = (index: number) => {
      if (targetRef) targetRef.current = valueAt(index);
    };

    /** 멈췄다. 이때만 값을 알린다 */
    const settle = () => {
      const index = clampIndex(Math.round(pos / ITEM_H));
      // 이어지는 휠은 같은 값의 첫 바퀴 자리로 옮겨 둔다. 보이는 모습은 같다.
      pos = (cyclic ? mod(index, n) : index) * ITEM_H;
      draw();
      const value = valueAt(index);
      setTarget(index);
      view.setAttribute('aria-valuenow', String(value));
      if (value !== reported) {
        reported = value;
        onChangeRef.current(value);
      }
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    /** index 칸으로 서서히 느려지며 가서 정확히 멈춘다 */
    const glideTo = (index: number, tau: number) => {
      stop();
      const goal = clampIndex(index) * ITEM_H;
      setTarget(clampIndex(index));
      const from = pos;
      const t0 = performance.now();
      const frame = (now: number) => {
        const left = (goal - from) * Math.exp(-(now - t0) / tau);
        if (Math.abs(left) < 0.5) {
          pos = goal;
          raf = 0;
          settle();
          return;
        }
        pos = goal - left;
        draw();
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };

    // ── 손가락(포인터) ──────────────────────────────────────
    let drag: {
      id: number;
      startY: number;
      startPos: number;
      moved: number;
      wasMoving: boolean;
      samples: { t: number; y: number }[];
    } | null = null;

    const onDown = (e: PointerEvent) => {
      if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const wasMoving = raf !== 0;
      stop();
      drag = {
        id: e.pointerId,
        startY: e.clientY,
        startPos: pos,
        moved: 0,
        wasMoving,
        samples: [{ t: e.timeStamp, y: e.clientY }],
      };
      view.setPointerCapture(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.startY;
      drag.moved = Math.max(drag.moved, Math.abs(dy));
      let next = drag.startPos - dy;
      if (!cyclic) {
        // 끝을 넘겨 끌면 뻑뻑하게 따라온다.
        const top = (n - 1) * ITEM_H;
        if (next < 0) next *= 0.35;
        else if (next > top) next = top + (next - top) * 0.35;
      }
      pos = next;
      draw();
      drag.samples.push({ t: e.timeStamp, y: e.clientY });
      if (drag.samples.length > 12) drag.samples.shift();
    };

    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      const nearest = Math.round(pos / ITEM_H);

      if (e.type === 'pointercancel') {
        glideTo(nearest, SNAP_MS);
        return;
      }
      if (d.moved < TAP_SLOP) {
        if (d.wasMoving) {
          // 도는 휠을 눌러 세웠다.
          glideTo(nearest, SNAP_MS);
          return;
        }
        // 숫자를 눌러 고른다. 보이는 자리는 가운데에서 0, ±55, ±90px이다.
        const box = view.getBoundingClientRect();
        const y = e.clientY - (box.top + box.height / 2);
        const steps = Math.abs(y) < 27 ? 0 : Math.abs(y) < 73 ? 1 : 2;
        glideTo(nearest + Math.sign(y) * steps, SNAP_MS * 1.5);
        return;
      }

      // 손을 떼기 직전의 속도 (px/ms). 멈췄다가 떼면 0이다.
      const recent = d.samples.filter((s) => e.timeStamp - s.t <= VELOCITY_WINDOW_MS);
      let v = 0;
      if (recent.length >= 2) {
        const a = recent[0];
        const b = recent[recent.length - 1];
        if (b.t > a.t) v = -(b.y - a.y) / (b.t - a.t);
      }
      v = Math.max(-MAX_FLING, Math.min(MAX_FLING, v));
      if (Math.abs(v) < MIN_FLING) {
        glideTo(nearest, SNAP_MS);
        return;
      }
      // 속도 v로 서서히 느려지면 v × GLIDE_MS 만큼 더 간다. 그 근처의 칸을 멈출 곳으로 정한다.
      glideTo(Math.round((pos + v * GLIDE_MS) / ITEM_H), GLIDE_MS);
    };

    // ── PC: 마우스 휠과 방향키 ──────────────────────────────
    let wheelIdle: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (drag) return;
      stop();
      const top = (n - 1) * ITEM_H;
      pos += e.deltaMode === 1 ? e.deltaY * ITEM_H : e.deltaY;
      if (!cyclic) pos = Math.min(top, Math.max(0, pos));
      draw();
      setTarget(clampIndex(Math.round(pos / ITEM_H)));
      clearTimeout(wheelIdle);
      wheelIdle = setTimeout(() => glideTo(Math.round(pos / ITEM_H), SNAP_MS), 90);
    };

    let keyGoal: number | null = null;
    const onKey = (e: KeyboardEvent) => {
      const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      if (by === 0 || drag) return;
      e.preventDefault();
      // 빠르게 여러 번 눌러도 누른 만큼 간다.
      const base = raf !== 0 && keyGoal !== null ? keyGoal : Math.round(pos / ITEM_H);
      keyGoal = clampIndex(base + by);
      glideTo(keyGoal, SNAP_MS);
    };

    draw();
    setTarget(Math.round(pos / ITEM_H));
    view.addEventListener('pointerdown', onDown);
    view.addEventListener('pointermove', onMove);
    view.addEventListener('pointerup', onUp);
    view.addEventListener('pointercancel', onUp);
    view.addEventListener('wheel', onWheel, { passive: false });
    view.addEventListener('keydown', onKey);
    return () => {
      stop();
      clearTimeout(wheelIdle);
      view.removeEventListener('pointerdown', onDown);
      view.removeEventListener('pointermove', onMove);
      view.removeEventListener('pointerup', onUp);
      view.removeEventListener('pointercancel', onUp);
      view.removeEventListener('wheel', onWheel);
      view.removeEventListener('keydown', onKey);
    };
  }, [min, max, cyclic, pad, wide, targetRef]);

  return (
    <div className={`wheel${wide ? ' is-wide' : ''}`}>
      <div className="wheel-box">{unit}</div>
      <div
        className="wheel-view"
        ref={viewRef}
        role="spinbutton"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={initial.current}
        tabIndex={0}
      >
        {/* 칸의 글자와 자리는 위의 draw가 직접 채운다. React는 빈 칸만 만들어 둔다. */}
        {Array.from({ length: POOL }, (_, i) => (
          <div key={i} className="wheel-item" aria-hidden="true" />
        ))}
      </div>
    </div>
  );
}
