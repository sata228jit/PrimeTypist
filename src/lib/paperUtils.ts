export const MAX_LONG_PAPER_CHARS = 15000;

/**
 * Normalizes pasted documents, essays, letters, notes, and prompts while
 * preserving paragraph and line breaks so papers render as a multi-line sheet
 * instead of collapsing into a single line.
 */
export function normalizeLongPaperText(
  raw: string,
  maxLength: number = MAX_LONG_PAPER_CHARS
): string {
  const normalized = raw
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\t/g, '  ')
    .replace(/\r\n|\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ ]{2,}/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return normalized.slice(0, maxLength);
}

export interface PaperStats {
  words: number;
  chars: number;
  lines: number;
  paragraphs: number;
}

export function getPaperStats(text: string): PaperStats {
  const trimmed = text.trim();
  if (!trimmed) {
    return { words: 0, chars: 0, lines: 0, paragraphs: 0 };
  }
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const lines = text.split('\n').length;
  const paragraphs = trimmed.split(/\n{2,}/).filter((p) => p.trim().length > 0).length;
  return {
    words,
    chars: text.length,
    lines,
    paragraphs,
  };
}

/**
 * Checks whether a typed key satisfies the expected character at `expected`,
 * allowing both Enter and Spacebar to advance across preserved newline breaks.
 */
export function isMatchingKeyForChar(typedKey: string, expectedChar: string): boolean {
  if (!expectedChar) return false;
  if (expectedChar === '\n') {
    return typedKey === 'Enter' || typedKey === ' ';
  }
  return typedKey === expectedChar;
}
