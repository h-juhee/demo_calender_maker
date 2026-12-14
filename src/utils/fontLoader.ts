import type { FontId } from '../types/font';

export async function ensureFontLoaded(id: FontId = 'pretendard') {
  if (id === 'pretendard') await document.fonts.load('700 16px "Pretendard Variable"');
}
