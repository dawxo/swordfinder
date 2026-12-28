import {
  findPhraseSpanIndex,
  MAX_WEAK_PHRASES,
  MAX_WORDS_PER_PHRASE,
  type ReplacementWord,
  type WeakPhraseMatch,
  type WordStrength,
  type WordsResponse,
} from "../shared/contract";
import { isPlainRecord } from "./record";

const MAX_WORD_LENGTH = 60;
const MAX_MEANING_LENGTH = 90;
const MAX_SWAP_LENGTH = 120;
const DEFAULT_STRENGTH: WordStrength = 3;

interface MatchCandidate {
  firstIndex: number;
  match: WeakPhraseMatch;
}

interface PlacedMatch {
  start: number;
  end: number;
  match: WeakPhraseMatch;
}

function normalizeWhitespace(rawText: string): string {
  return rawText.trim().replace(/\s+/g, " ");
}

function truncateAtWordBoundary(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }

  const clipped = text.slice(0, maxLength - 1);
  const lastSpaceIndex = clipped.lastIndexOf(" ");
  const boundaryText =
    lastSpaceIndex >= Math.floor(maxLength * 0.4)
      ? clipped.slice(0, lastSpaceIndex)
      : clipped;

  return `${boundaryText.replace(/[\s,;:-]+$/, "")}\u2026`;
}

function cleanMeaning(rawMeaning: string): string {
  const withoutTrailingPeriods = normalizeWhitespace(rawMeaning)
    .replace(/\.+$/, "")
    .trim();
  return truncateAtWordBoundary(withoutTrailingPeriods, MAX_MEANING_LENGTH);
}

function normalizeStrength(rawStrength: unknown): WordStrength {
  if (typeof rawStrength !== "number" || !Number.isFinite(rawStrength)) {
    return DEFAULT_STRENGTH;
  }
  return Math.min(5, Math.max(1, Math.round(rawStrength))) as WordStrength;
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function resolveMatchedWeakPhrase(
  trimmedText: string,
  rawWeak: string,
): { weak: string; firstIndex: number } | null {
  const trimmedWeak = rawWeak.trim();
  if (trimmedWeak.length === 0) {
    return null;
  }

  const exactIndex = findPhraseSpanIndex(trimmedText, trimmedWeak);
  if (exactIndex >= 0) {
    return { weak: trimmedWeak, firstIndex: exactIndex };
  }

  // Fallback for minor model normalization (smart apostrophes or collapsed whitespace/newlines).
  const loosePattern = escapeRegExp(trimmedWeak)
    .replace(/\s+/g, "\\s+")
    .replace(/['\u2019]/g, "['\u2019]");

  for (const [sourcePhrase] of trimmedText.matchAll(
    new RegExp(loosePattern, "gu"),
  )) {
    const matchedIndex = findPhraseSpanIndex(trimmedText, sourcePhrase);
    if (matchedIndex >= 0) {
      return { weak: sourcePhrase, firstIndex: matchedIndex };
    }
  }

  return null;
}

function filterReplacementWords(
  rawWords: unknown[],
  isWholeTextMatch: boolean,
): ReplacementWord[] {
  const seenWords = new Set<string>();
  const filteredWords: ReplacementWord[] = [];

  for (const rawReplacement of rawWords) {
    if (
      !isPlainRecord(rawReplacement) ||
      typeof rawReplacement.word !== "string" ||
      typeof rawReplacement.meaning !== "string"
    ) {
      continue;
    }

    const cleanedWord = normalizeWhitespace(rawReplacement.word);
    if (cleanedWord.length === 0 || cleanedWord.length > MAX_WORD_LENGTH) {
      continue;
    }

    const normalizedKey = cleanedWord.toLowerCase();
    if (seenWords.has(normalizedKey)) {
      continue;
    }

    const normalizedSwap =
      typeof rawReplacement.swap === "string"
        ? normalizeWhitespace(rawReplacement.swap)
        : "";
    if (normalizedSwap.length > MAX_SWAP_LENGTH) {
      continue;
    }

    // Only fall back to `word` when replacing the entire input phrase; in a sentence a missing swap can break grammar.
    const resolvedSwap =
      normalizedSwap.length > 0
        ? normalizedSwap
        : isWholeTextMatch
          ? cleanedWord
          : "";
    if (resolvedSwap.length === 0) {
      continue;
    }

    seenWords.add(normalizedKey);
    filteredWords.push({
      word: cleanedWord,
      strength: normalizeStrength(rawReplacement.strength),
      meaning: cleanMeaning(rawReplacement.meaning),
      swap: resolvedSwap,
    });
  }

  return filteredWords
    .sort((left, right) => left.strength - right.strength)
    .slice(0, MAX_WORDS_PER_PHRASE);
}

function overlapsExisting(
  start: number,
  end: number,
  placedMatches: PlacedMatch[],
): boolean {
  return placedMatches.some(
    (placedMatch) => start < placedMatch.end && end > placedMatch.start,
  );
}

function findNextNonOverlappingStart(
  trimmedText: string,
  weak: string,
  placedMatches: PlacedMatch[],
): number {
  let cursor = 0;

  while (true) {
    const start = findPhraseSpanIndex(trimmedText, weak, cursor);
    if (start < 0) {
      return -1;
    }

    const end = start + weak.length;
    if (!overlapsExisting(start, end, placedMatches)) {
      return start;
    }

    cursor = start + 1;
  }
}

function collectMatchCandidates(
  rawMatches: unknown[],
  trimmedText: string,
): MatchCandidate[] {
  const candidates: MatchCandidate[] = [];

  for (const rawMatch of rawMatches) {
    if (
      !isPlainRecord(rawMatch) ||
      typeof rawMatch.weak !== "string" ||
      !Array.isArray(rawMatch.words)
    ) {
      continue;
    }

    const resolvedWeak = resolveMatchedWeakPhrase(trimmedText, rawMatch.weak);
    if (resolvedWeak === null) {
      continue;
    }

    const isWholeTextMatch = resolvedWeak.weak === trimmedText;
    const filteredWords = filterReplacementWords(
      rawMatch.words,
      isWholeTextMatch,
    );
    if (filteredWords.length === 0) {
      continue;
    }

    candidates.push({
      firstIndex: resolvedWeak.firstIndex,
      match: {
        weak: resolvedWeak.weak,
        words: filteredWords,
      },
    });
  }

  return candidates;
}

function placeNonOverlappingMatches(
  candidates: MatchCandidate[],
  trimmedText: string,
): WeakPhraseMatch[] {
  // Prefer earlier spans, breaking ties in favor of longer phrases (e.g. "a very tired" over "very tired").
  const sortedCandidates = [...candidates].sort(
    (left, right) =>
      left.firstIndex - right.firstIndex ||
      right.match.weak.length - left.match.weak.length,
  );

  const placedMatches: PlacedMatch[] = [];
  for (const candidate of sortedCandidates) {
    const start = findNextNonOverlappingStart(
      trimmedText,
      candidate.match.weak,
      placedMatches,
    );
    if (start < 0) {
      continue;
    }

    placedMatches.push({
      start,
      end: start + candidate.match.weak.length,
      match: candidate.match,
    });
  }

  return placedMatches
    .sort((left, right) => left.start - right.start)
    .slice(0, MAX_WEAK_PHRASES)
    .map((placedMatch) => placedMatch.match);
}

export function filterWordsResponse(
  rawPayload: unknown,
  trimmedText: string,
): WordsResponse | null {
  if (!Array.isArray(rawPayload)) {
    return null;
  }

  if (rawPayload.length === 0) {
    return [];
  }

  const candidates = collectMatchCandidates(rawPayload, trimmedText);
  const placedMatches = placeNonOverlappingMatches(candidates, trimmedText);

  // If the model returned items but none survived validation, treat it as broken upstream output (502).
  return placedMatches.length === 0 ? null : placedMatches;
}
