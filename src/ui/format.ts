import { totalDurationSec } from '../domain/timer/sequence';
import type { Timer } from '../domain/timer/types';

// 화면에 보여 줄 글자를 만드는 도우미.

const pad2 = (v: number) => String(v).padStart(2, '0');

/** 분:초 (예: 00:30, 50:10, 99:59). 100분 이상이면 시:분:초 (예: 1:40:00, 2:00:00) */
export function formatClock(total_sec: number): string {
  const s = Math.max(0, Math.floor(total_sec));
  const min = Math.floor(s / 60);
  if (min >= 100) return `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}`;
  return `${pad2(min)}:${pad2(s % 60)}`;
}

/** 받침이 있는지. 한글과 숫자로 끝나는 말만 가린다. 모르면 true(을, 은) */
function hasFinalConsonant(word: string): boolean {
  const ch = word.trim().slice(-1);
  if (ch === '') return true;
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  // 숫자는 읽는 소리로 가린다: 2(이), 4(사), 5(오), 9(구)는 받침이 없다.
  if (/[0-9]/.test(ch)) return !'2459'.includes(ch);
  return true;
}

/** 목적격 조사를 붙인다: "스파링을", "타바타를" */
export function withObjectParticle(word: string): string {
  return `${word}${hasFinalConsonant(word) ? '을' : '를'}`;
}

/** 목록의 구성 요약 (예: "3구간 · 8라운드 · 3세트") */
export function timerSummary(timer: Timer): string {
  const parts: string[] = [];
  if (timer.type === 'CUSTOM') parts.push(`${timer.intervals.length}구간`);
  parts.push(`${timer.round_count}라운드`, `${timer.set_count}세트`);
  if (timer.cycle_count >= 2) parts.push(`${timer.cycle_count}사이클`);
  return parts.join(' · ');
}

/** 전체 소요 시간 (분:초) */
export function timerTotalClock(timer: Timer): string {
  return formatClock(totalDurationSec(timer));
}
