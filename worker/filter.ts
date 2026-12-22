import type { WordCategory, WordsResponse } from "../shared/contract";

const MAX_CATEGORIES = 4;
const MAX_WORDS_PER_CATEGORY = 5;
const FALLBACK_TONE_LABEL = "Other";
const EMPTY_RESULTS_NOTE = "No single-word replacements found.";

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function buildExcludedInputWords(trimmedQuery: string): Set<string> {
  const normalizedQuery = trimmedQuery.toLowerCase();
  const excludedWords = new Set<string>([normalizedQuery]);

  for (const rawToken of normalizedQuery.split(/\s+/)) {
    const cleanedToken = rawToken.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
    if (cleanedToken.length > 0) {
      excludedWords.add(cleanedToken);
    }
  }

  return excludedWords;
}

export function filterWordsResponse(
  rawPayload: unknown,
  trimmedQuery: string,
): WordsResponse | null {
  if (
    !isPlainRecord(rawPayload) ||
    typeof rawPayload.note !== "string" ||
    !Array.isArray(rawPayload.categories)
  ) {
    return null;
  }

  const excludedWords = buildExcludedInputWords(trimmedQuery);
  const seenWords = new Set<string>();
  const filteredCategories: WordCategory[] = [];

  for (const rawCategory of rawPayload.categories) {
    if (
      !isPlainRecord(rawCategory) ||
      typeof rawCategory.tone !== "string" ||
      !Array.isArray(rawCategory.words)
    ) {
      return null;
    }

    const filteredWords: string[] = [];

    for (const rawWord of rawCategory.words) {
      if (typeof rawWord !== "string") {
        return null;
      }

      if (filteredWords.length >= MAX_WORDS_PER_CATEGORY) {
        continue;
      }

      const trimmedWord = rawWord.trim();
      // Drop multi-word phrases while keeping hyphenated compounds and valid -ly words.
      if (trimmedWord.length === 0 || /\s/.test(trimmedWord)) {
        continue;
      }

      const normalizedWord = trimmedWord.toLowerCase();
      if (excludedWords.has(normalizedWord) || seenWords.has(normalizedWord)) {
        continue;
      }

      seenWords.add(normalizedWord);
      filteredWords.push(trimmedWord);
    }

    if (
      filteredWords.length > 0 &&
      filteredCategories.length < MAX_CATEGORIES
    ) {
      filteredCategories.push({
        tone: rawCategory.tone.trim() || FALLBACK_TONE_LABEL,
        words: filteredWords,
      });
    }
  }

  const trimmedNote = rawPayload.note.trim();

  if (filteredCategories.length === 0) {
    // Only keep the model's note when the model itself returned no categories;
    // if filtering stripped every candidate word, use the fallback note instead.
    const emptyNote =
      rawPayload.categories.length === 0 && trimmedNote.length > 0
        ? trimmedNote
        : EMPTY_RESULTS_NOTE;
    return { note: emptyNote, categories: [] };
  }

  return { note: trimmedNote, categories: filteredCategories };
}
