export type TextPart<T> = { text: string; mark: T | null };

/** Splits text into plain and marked pieces by [start, end) ranges, e.g. personal data found by the redactor. */
export function splitByRanges<T extends { start: number; end: number }>(text: string, ranges: T[]): TextPart<T>[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const parts: TextPart<T>[] = [];
  let cursor = 0;
  for (const range of sorted) {
    if (range.start < cursor || range.end > text.length) continue;
    if (range.start > cursor) parts.push({ text: text.slice(cursor, range.start), mark: null });
    parts.push({ text: text.slice(range.start, range.end), mark: range });
    cursor = range.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), mark: null });
  return parts;
}

/** Replaces the ranges with their masks, from the end so earlier positions stay valid. */
export function applyMasks(text: string, ranges: { start: number; end: number; masked: string }[]): string {
  return [...ranges]
    .sort((a, b) => b.start - a.start)
    .reduce((result, r) => result.slice(0, r.start) + r.masked + result.slice(r.end), text);
}
