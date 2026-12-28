import type {
  ReplacementWord,
  WeakPhraseMatch,
  WordStrength,
  WordsRequest,
  WordsResponse,
} from "../shared/contract";

export type LookupResult =
  | { kind: "ok"; matches: WordsResponse }
  | { kind: "rate_limited" }
  | { kind: "safety_blocked" }
  | { kind: "session_expired" }
  | { kind: "aborted" }
  | { kind: "error" };

// Session-only in-memory cache (never persisted to localStorage).
const lookupCache = new Map<string, WordsResponse>();

function isWordStrength(candidate: unknown): candidate is WordStrength {
  return (
    typeof candidate === "number" &&
    Number.isInteger(candidate) &&
    candidate >= 1 &&
    candidate <= 5
  );
}

function isReplacementWord(candidate: unknown): candidate is ReplacementWord {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    "word" in candidate &&
    typeof candidate.word === "string" &&
    "strength" in candidate &&
    isWordStrength(candidate.strength) &&
    "meaning" in candidate &&
    typeof candidate.meaning === "string" &&
    "swap" in candidate &&
    typeof candidate.swap === "string"
  );
}

function isWeakPhraseMatch(candidate: unknown): candidate is WeakPhraseMatch {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    "weak" in candidate &&
    typeof candidate.weak === "string" &&
    "words" in candidate &&
    Array.isArray(candidate.words) &&
    candidate.words.every(isReplacementWord)
  );
}

function isWordsResponse(candidate: unknown): candidate is WordsResponse {
  return Array.isArray(candidate) && candidate.every(isWeakPhraseMatch);
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

export function getCachedLookup(
  trimmedText: string,
): WordsResponse | undefined {
  return lookupCache.get(trimmedText);
}

export async function lookupWords(
  trimmedText: string,
  signal: AbortSignal,
  options?: { bypassCache?: boolean },
): Promise<LookupResult> {
  if (!options?.bypassCache) {
    const cachedMatches = lookupCache.get(trimmedText);
    if (cachedMatches !== undefined) {
      return { kind: "ok", matches: cachedMatches };
    }
  }

  const requestBody: WordsRequest = { text: trimmedText };

  let response: Response;
  try {
    response = await fetch("/api/words", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
      redirect: "manual",
      signal,
    });
  } catch (error: unknown) {
    if (signal.aborted || isAbortError(error)) {
      return { kind: "aborted" };
    }
    return { kind: "error" };
  }

  if (
    response.type === "opaqueredirect" ||
    response.status === 401 ||
    response.status === 403
  ) {
    return { kind: "session_expired" };
  }

  if (response.status === 429) {
    return { kind: "rate_limited" };
  }

  if (response.status === 422) {
    return { kind: "safety_blocked" };
  }

  if (!response.ok) {
    return { kind: "error" };
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return { kind: "session_expired" };
  }

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch (error: unknown) {
    if (signal.aborted || isAbortError(error)) {
      return { kind: "aborted" };
    }
    return { kind: "error" };
  }

  if (signal.aborted) {
    return { kind: "aborted" };
  }

  if (!isWordsResponse(responseBody)) {
    return { kind: "error" };
  }

  lookupCache.set(trimmedText, responseBody);
  return { kind: "ok", matches: responseBody };
}
