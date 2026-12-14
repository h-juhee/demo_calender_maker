export type FontId = 'pretendard' | 'serif';
export type FontWeight = 300 | 400 | 500 | 600 | 700 | 800 | 900;

export interface FontOption {
  id: FontId;
  /** 폰트 선택 UI에 표시할 이름. */
  name: string;
  /** 실제 렌더링에 사용할 CSS font-family 값(폴백 체인 포함). */
  family: string;
}

export const DEFAULT_FONT_ID: FontId = 'pretendard';

const FALLBACK_CHAIN =
  "'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, Roboto, 'Malgun Gothic', sans-serif";

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'pretendard',
    name: 'Pretendard',
    family: `'Pretendard Variable', 'Pretendard', ${FALLBACK_CHAIN}`,
  },
  {
    id: 'serif', name: '기본 명조', family: 'serif',
  },
];

/** id에 해당하는 폰트를 찾아 반환하고, 없거나 지정되지 않았으면 기본값(Pretendard)으로 대체합니다. */
export function getFontOption(id: FontId | undefined): FontOption {
  return FONT_OPTIONS.find((font) => font.id === id) ?? FONT_OPTIONS[0];
}
