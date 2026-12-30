import { useState } from 'react';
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

/** 공통 시간 휠 (분, 초). 00:00도 고를 수 있지만 저장할 때 막는다 (EX-07) */
export function TimeWheelSheet({ title, value, onConfirm, onClose }: SheetProps) {
  const [min, setMin] = useState(Math.floor(value / 60));
  const [sec, setSec] = useState(value % 60);
  return (
    <BottomSheet
      title={title}
      description="위아래로 굴려 맞춰요. 1초부터 99분 59초까지"
      onClose={onClose}
    >
      <div className="wheels">
        <WheelPicker min={0} max={99} value={min} onChange={setMin} cyclic pad unit="분" label="분" />
        <div className="wheels-colon">:</div>
        <WheelPicker min={0} max={59} value={sec} onChange={setSec} cyclic pad unit="초" label="초" />
      </div>
      <Actions onClose={onClose} onConfirm={() => onConfirm(min * 60 + sec)} />
    </BottomSheet>
  );
}

/** 공통 횟수 휠 (1~99) */
export function CountWheelSheet({ title, value, unit, onConfirm, onClose }: SheetProps & { unit: string }) {
  const [count, setCount] = useState(value);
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
          value={count}
          onChange={setCount}
          unit={unit}
          wide
          label={title}
        />
      </div>
      <Actions onClose={onClose} onConfirm={() => onConfirm(count)} />
    </BottomSheet>
  );
}
