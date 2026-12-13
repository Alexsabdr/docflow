/** Word-level comparison of two revisions, shown to approvers as an editor's markup. */

export type DiffPart = { kind: 'same' | 'added' | 'removed'; text: string };

/** Words with the whitespace after them, so the joined parts reproduce the text exactly. */
function tokens(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? [];
}

/**
 * Longest common subsequence over words. O(n·m) memory is fine for documents of a few thousand words;
 * the common prefix and suffix are cut first, which is most of the text in a typical correction.
 */
export function diffWords(before: string, after: string): DiffPart[] {
  // Words are compared without the whitespace after them: a new paragraph after a word must not
  // turn that word into "removed and added again". The text shown is always the newer one.
  const ta = tokens(before);
  const tb = tokens(after);
  const a = ta.map((t) => t.trimEnd());
  const b = tb.map((t) => t.trimEnd());
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const lcs: number[][] = Array.from({ length: midA.length + 1 }, () => new Array<number>(midB.length + 1).fill(0));
  for (let i = midA.length - 1; i >= 0; i--) {
    for (let j = midB.length - 1; j >= 0; j--) {
      lcs[i][j] = midA[i] === midB[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const parts: DiffPart[] = [];
  const push = (kind: DiffPart['kind'], text: string) => {
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += text;
    else if (text) parts.push({ kind, text });
  };
  push('same', tb.slice(0, start).join(''));
  let i = 0;
  let j = 0;
  while (i < midA.length || j < midB.length) {
    if (i < midA.length && j < midB.length && midA[i] === midB[j]) {
      push('same', tb[start + j]);
      i++;
      j++;
    } else if (j < midB.length && (i === midA.length || lcs[i][j + 1] >= lcs[i + 1][j])) {
      push('added', tb[start + j++]);
    } else {
      push('removed', ta[start + i++]);
    }
  }
  push('same', tb.slice(endB).join(''));
  return parts;
}

export function hasChanges(parts: DiffPart[]): boolean {
  return parts.some((p) => p.kind !== 'same');
}
