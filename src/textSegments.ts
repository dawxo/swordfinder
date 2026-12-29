import { findPhraseSpanIndex, type WeakPhraseMatch } from "../shared/contract";

export type TextSegment =
  | { kind: "text"; value: string; startOffset: number }
  | { kind: "match"; match: WeakPhraseMatch; matchIndex: number };

const NON_PUNCTUATION_PATTERN = /[\p{L}\p{N}]/u;

export function cutTextSegments(
  text: string,
  matches: WeakPhraseMatch[],
): TextSegment[] {
  const positionedMatches = matches
    .map((match) => ({
      match,
      firstIndex: findPhraseSpanIndex(text, match.weak),
    }))
    .filter((positionedMatch) => positionedMatch.firstIndex >= 0)
    .sort(
      (left, right) =>
        left.firstIndex - right.firstIndex ||
        right.match.weak.length - left.match.weak.length,
    );

  const segments: TextSegment[] = [];
  let cursor = 0;
  let matchIndex = 0;

  for (const positionedMatch of positionedMatches) {
    const startIndex = findPhraseSpanIndex(
      text,
      positionedMatch.match.weak,
      cursor,
    );
    if (startIndex < 0) {
      continue;
    }

    if (startIndex > cursor) {
      segments.push({
        kind: "text",
        value: text.slice(cursor, startIndex),
        startOffset: cursor,
      });
    }

    segments.push({ kind: "match", match: positionedMatch.match, matchIndex });
    matchIndex += 1;
    cursor = startIndex + positionedMatch.match.weak.length;
  }

  if (cursor < text.length) {
    segments.push({
      kind: "text",
      value: text.slice(cursor),
      startOffset: cursor,
    });
  }

  return segments;
}

export function getMatchedPhrases(segments: TextSegment[]): WeakPhraseMatch[] {
  return segments.flatMap((segment) =>
    segment.kind === "match" ? [segment.match] : [],
  );
}

export function isPhraseMode(segments: TextSegment[]): boolean {
  let matchCount = 0;
  for (const segment of segments) {
    if (segment.kind === "match") {
      matchCount += 1;
    } else if (NON_PUNCTUATION_PATTERN.test(segment.value)) {
      return false;
    }
  }
  return matchCount === 1;
}

export function getDefaultPickIndex(match: WeakPhraseMatch): number {
  const strongIndex = match.words.findIndex((word) => word.strength >= 4);
  return strongIndex < 0 ? Math.max(0, match.words.length - 1) : strongIndex;
}

export function buildFixedSentence(
  segments: TextSegment[],
  pickedWordIndices: number[],
): string {
  return segments
    .map((segment) => {
      if (segment.kind === "text") {
        return segment.value;
      }
      const chosenIndex = pickedWordIndices[segment.matchIndex] ?? 0;
      return segment.match.words[chosenIndex]?.swap ?? segment.match.weak;
    })
    .join("")
    .trim();
}
