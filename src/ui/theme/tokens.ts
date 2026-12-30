// 디자인 토큰 (CLAUDE.md 8장). 이름은 Figma 변수 이름을 그대로 쓴다.
// 8장의 표에 있는 값이 우선이고, 표에 없는 값은 design/ 폴더의 PNG에서 읽었다.
// 색을 바꿀 때는 이 파일만 고치면 된다. CSS에서는 `--bg-base`처럼 `/`를 `-`로 바꾼 이름으로 쓴다.

export const colors = {
  // 8장에서 확인된 값
  'bg/base': '#0D0E10',
  'text/primary': '#F5F6F7',
  'line/default': '#32363D',
  'phase/work': '#C8F53C',
  'phase/on-work': '#0D0E10',
  'phase/rest': '#2F6BFF',
  'phase/prepare': '#FFB01F',

  // PNG에서 읽은 값 (이름은 이 파일이 붙였다)
  'bg/card': '#1A1C20',
  'bg/raised': '#272A30',
  'text/secondary': '#9BA1AB',
  'text/tertiary': '#5B616B',
  'phase/on-rest': '#FFFFFF',
  'phase/on-prepare': '#0D0E10',
  'accent/soft': '#323A23',
  'status/danger': '#FF5A4F',
  'bg/scrim': 'rgba(0, 0, 0, 0.6)',
} as const;

export type ColorToken = keyof typeof colors;

export const fonts = {
  kr: "'Noto Sans KR Variable', 'Noto Sans KR', system-ui, sans-serif",
  num: "'Barlow Condensed', 'Noto Sans KR Variable', system-ui, sans-serif",
} as const;

/** 토큰을 CSS 변수로 내보낸다. 앱을 그리기 전에 한 번 부른다 */
export function applyTheme(root: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(colors)) {
    root.style.setProperty(`--${name.replace('/', '-')}`, value);
  }
  root.style.setProperty('--font-kr', fonts.kr);
  root.style.setProperty('--font-num', fonts.num);
}
