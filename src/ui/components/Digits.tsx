/** 1초마다 바뀌는 숫자를 글자마다 고정된 칸에 그린다 (예: "00:42") */
export function Digits({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`digits${className ? ` ${className}` : ''}`} role="text" aria-label={text}>
      {[...text].map((ch, i) => (
        <span key={i} className={ch === ':' ? 'is-sep' : undefined} aria-hidden="true">
          {ch}
        </span>
      ))}
    </span>
  );
}
