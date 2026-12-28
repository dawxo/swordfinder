export const MAX_TEXT_LENGTH = 1500;
export const MAX_WEAK_PHRASES = 5;
export const MAX_WORDS_PER_PHRASE = 6;

export type WordStrength = 1 | 2 | 3 | 4 | 5;

export interface WordsRequest {
  text: string;
}

export interface ReplacementWord {
  word: string;
  strength: WordStrength;
  meaning: string;
  swap: string;
}

export interface WeakPhraseMatch {
  weak: string;
  words: ReplacementWord[];
}

export type WordsResponse = WeakPhraseMatch[];

export interface ApiErrorResponse {
  error: string;
}

const WORD_CHAR_PATTERN = /[\p{L}\p{N}]/u;

function isWordChar(character: string | undefined): boolean {
  return character !== undefined && WORD_CHAR_PATTERN.test(character);
}

function isApostrophe(character: string | undefined): boolean {
  return character === "'" || character === "\u2019";
}

function hasValidLeftBoundary(text: string, index: number): boolean {
  if (index <= 0) {
    return true;
  }

  const previousChar = text[index - 1];
  if (isWordChar(previousChar)) {
    return false;
  }

  // Prevent matching the tail of a contraction (e.g. "t" inside "can't"), while allowing quoted phrases ('very good').
  if (isApostrophe(previousChar) && isWordChar(text[index - 2])) {
    return false;
  }

  return true;
}

function hasValidRightBoundary(text: string, endIndex: number): boolean {
  if (endIndex >= text.length) {
    return true;
  }

  const nextChar = text[endIndex];
  if (isWordChar(nextChar)) {
    return false;
  }

  // Prevent matching the stem of a contraction (e.g. "can" inside "can't"), while allowing quoted phrases ('very good').
  if (isApostrophe(nextChar) && isWordChar(text[endIndex + 1])) {
    return false;
  }

  return true;
}

/**
 * Finds the first index of `phrase` in `text` at or after `fromIndex`
 * respecting word boundaries when `phrase` starts or ends with a word character.
 */
export function findPhraseSpanIndex(
  text: string,
  phrase: string,
  fromIndex = 0,
): number {
  if (phrase.length === 0) {
    return -1;
  }

  const needsLeftBoundary = isWordChar(phrase[0]);
  const needsRightBoundary = isWordChar(phrase[phrase.length - 1]);
  let searchStart = Math.max(0, fromIndex);

  while (searchStart <= text.length - phrase.length) {
    const matchIndex = text.indexOf(phrase, searchStart);
    if (matchIndex < 0) {
      return -1;
    }

    const endIndex = matchIndex + phrase.length;
    const leftOk = !needsLeftBoundary || hasValidLeftBoundary(text, matchIndex);
    const rightOk =
      !needsRightBoundary || hasValidRightBoundary(text, endIndex);

    if (leftOk && rightOk) {
      return matchIndex;
    }

    searchStart = matchIndex + 1;
  }

  return -1;
}
