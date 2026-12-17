import type { WordCategory, WordsResponse } from "../shared/contract";

const MAX_CATEGORIES = 4;
const FALLBACK_TONE_LABEL = "Other";
const EMPTY_RESULTS_NOTE = "No single-word replacements found.";

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

  const normalizedQuery = trimmedQuery.toLowerCase();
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

      const trimmedWord = rawWord.trim();
      // Drop multi-word phrases while keeping hyphenated compounds and valid -ly words.
      if (trimmedWord.length === 0 || /\s/.test(trimmedWord)) {
        continue;
      }

      const normalizedWord = trimmedWord.toLowerCase();
      if (normalizedWord === normalizedQuery || seenWords.has(normalizedWord)) {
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
