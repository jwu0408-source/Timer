import { useRef } from 'react';
import { LIMITS } from '../../domain/timer/types';
import { BottomSheet } from './BottomSheet';
import { WheelPicker } from './WheelPicker';

type SheetProps = {
  title: string;
  value: number;
  onConfirm(value: number): void;
  onClose(): void;
};

function Actions({ onClose, onConfirm }: { onClose(): void; onConfirm(): void }) {
  return (
    <div className="wheel-actions">
      <button type="button" className="btn" onClick={onClose}>
        취소
      </button>
      <button type="button" className="btn is-primary" onClick={onConfirm}>
        확인
      </button>
    </div>
  );
}

// 시트는 고른 값을 화면에 따로 그리지 않으므로 React 상태 없이 ref에만 둔다.
// 휠은 멈췄을 때 onChange로 값을 알려 주고, 손을 떼는 순간 멈출 값을 targetRef에 적어 둔다.
// 그래서 아직 도는 중에 확인을 눌러도 휠이 멈출 값으로 확정된다.

/** 공통 시간 휠 (분, 초). 00:00도 고를 수 있지만 저장할 때 막는다 (EX-07) */
export function TimeWheelSheet({ title, value, onConfirm, onClose }: SheetProps) {
  const min = useRef(Math.floor(value / 60));
  const sec = useRef(value % 60);
  return (
    <BottomSheet
      title={title}
      description="위아래로 굴려 맞춰요. 1초부터 99분 59초까지"
      onClose={onClose}
    >
      <div className="wheels">
        <WheelPicker
          min={0}
          max={99}
          value={Math.floor(value / 60)}
          onChange={(v) => (min.current = v)}
          targetRef={min}
          cyclic
          pad
          unit="분"
          label="분"
        />
        <div className="wheels-colon">:</div>
        <WheelPicker
          min={0}
          max={59}
          value={value % 60}
          onChange={(v) => (sec.current = v)}
          targetRef={sec}
          cyclic
          pad
          unit="초"
          label="초"
        />
      </div>
      <Actions onClose={onClose} onConfirm={() => onConfirm(min.current * 60 + sec.current)} />
    </BottomSheet>
  );
}

/** 공통 횟수 휠 (1~99) */
export function CountWheelSheet({ title, value, unit, onConfirm, onClose }: SheetProps & { unit: string }) {
  const count = useRef(value);
  return (
    <BottomSheet
      title={title}
      description="위아래로 굴려 맞춰요. 1회부터 99회까지"
      onClose={onClose}
    >
      <div className="wheels">
        <WheelPicker
          min={LIMITS.REPEAT_MIN}
          max={LIMITS.REPEAT_MAX}
          value={value}
          onChange={(v) => (count.current = v)}
          targetRef={count}
          unit={unit}
          wide
          label={title}
        />
      </div>
      <Actions onClose={onClose} onConfirm={() => onConfirm(count.current)} />
    </BottomSheet>
  );
}
