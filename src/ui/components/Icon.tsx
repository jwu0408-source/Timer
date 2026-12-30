import type { ReactNode } from 'react';

// 아이콘. 모두 24×24 기준의 선 그림이고 글자색을 따라간다.

export type IconName =
  | 'close'
  | 'back'
  | 'chevron-right'
  | 'chevron-down'
  | 'chevron-up'
  | 'pencil'
  | 'plus'
  | 'trash'
  | 'more'
  | 'play'
  | 'pause'
  | 'reset'
  | 'skip'
  | 'flag'
  | 'check'
  | 'handle'
  | 'speaker';

const PATHS: Record<IconName, ReactNode> = {
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  'chevron-right': <path d="M9 5l7 7-7 7" />,
  'chevron-down': <path d="M5 9l7 7 7-7" />,
  'chevron-up': <path d="M5 15l7-7 7 7" />,
  pencil: (
    <>
      <path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 013 3L8 18.5 4 20z" />
      <path d="M14.5 6l3 3" />
    </>
  ),
  plus: <path d="M12 4v16M4 12h16" />,
  trash: (
    <>
      <path d="M4 7h16M9 7V4.5h6V7" />
      <path d="M6.5 7l.8 12.5h9.4L17.5 7" />
    </>
  ),
  more: (
    <g fill="currentColor" stroke="none">
      <circle cx="12" cy="5" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="12" cy="19" r="1.7" />
    </g>
  ),
  play: <path d="M7 4.500v15l12-7.500z" fill="currentColor" stroke="none" />,
  pause: (
    <g fill="currentColor" stroke="none">
      <rect x="6.5" y="5" width="3.6" height="14" rx="0.8" />
      <rect x="13.9" y="5" width="3.6" height="14" rx="0.8" />
    </g>
  ),
  reset: (
    <>
      <path d="M4.5 12a7.5 7.5 0 107.5-7.500c-2.4 0-4.5 1.1-5.9 2.8" />
      <path d="M5.5 3.500v4h4" />
    </>
  ),
  skip: (
    <>
      <path d="M5 5v14l10-7z" fill="currentColor" stroke="none" />
      <path d="M18 5v14" />
    </>
  ),
  flag: <path d="M6 21V4h11l-2.5 4.500L17 13H6" />,
  check: <path d="M4.5 12.500l5 5L19.5 7" />,
  handle: <path d="M4 9.500h16M4 14.500h16" />,
  speaker: (
    <>
      <path d="M4 9.500v5h3.500L12 18V6L7.5 9.500z" />
      <path d="M15.5 9.500a3.5 3.5 0 010 5" />
    </>
  ),
};

export function Icon({ name, size = 24, strokeWidth = 2 }: { name: IconName; size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
