import type { LayerEdit } from '../types/schedule';

export function applyTextColorRange(
  ranges: LayerEdit['textColorRanges'],
  start: number,
  end: number,
  color: string,
): NonNullable<LayerEdit['textColorRanges']> {
  return applyTextStyleRange(ranges, start, end, { color });
}

export function applyTextStyleRange(
  ranges: LayerEdit['textColorRanges'],
  start: number,
  end: number,
  patch: { color?: string; fontScale?: number; fontWeight?: LayerEdit['fontWeight'] },
): NonNullable<LayerEdit['textColorRanges']> {
  if (start >= end) return ranges ?? [];

  const boundaries = new Set([start, end]);
  for (const range of ranges ?? []) {
    boundaries.add(range.start);
    boundaries.add(range.end);
  }
  const points = [...boundaries].sort((left, right) => left - right);
  const result: NonNullable<LayerEdit['textColorRanges']> = [];

  for (let index = 0; index < points.length - 1; index += 1) {
    const segmentStart = points[index];
    const segmentEnd = points[index + 1];
    if (segmentStart === segmentEnd) continue;
    const existing = ranges?.find((range) => range.start <= segmentStart && range.end >= segmentEnd);
    const segmentStyle = { ...(existing?.color !== undefined ? { color: existing.color } : {}),
      ...(existing?.fontScale !== undefined ? { fontScale: existing.fontScale } : {}),
      ...(existing?.fontWeight !== undefined ? { fontWeight: existing.fontWeight } : {}),
      ...(segmentStart >= start && segmentEnd <= end ? patch : {}) };
    if (segmentStyle.color === undefined && segmentStyle.fontScale === undefined && segmentStyle.fontWeight === undefined) continue;
    const previous = result[result.length - 1];
    if (previous?.end === segmentStart && previous.color === segmentStyle.color && previous.fontScale === segmentStyle.fontScale && previous.fontWeight === segmentStyle.fontWeight) {
      previous.end = segmentEnd;
    } else {
      result.push({ start: segmentStart, end: segmentEnd, ...segmentStyle });
    }
  }
  return result;
}
