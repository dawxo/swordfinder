import type {
  WordCategory,
  WordsRequest,
  WordsResponse,
} from "../shared/contract";

export type FetchWordsResult =
  | { kind: "ok"; response: WordsResponse }
  | { kind: "error"; message: string }
  | { kind: "session_expired" }
  | { kind: "aborted" };

function isWordCategory(candidate: unknown): candidate is WordCategory {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    "tone" in candidate &&
    typeof candidate.tone === "string" &&
    "words" in candidate &&
    Array.isArray(candidate.words) &&
    candidate.words.every((word) => typeof word === "string")
  );
}

function isWordsResponse(candidate: unknown): candidate is WordsResponse {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    "note" in candidate &&
    typeof candidate.note === "string" &&
    "categories" in candidate &&
    Array.isArray(candidate.categories) &&
    candidate.categories.every(isWordCategory)
  );
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

function mapStatusToErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "Invalid word or phrase";
    case 429:
      return "Too many requests—try again";
    case 500:
      return "Service unavailable";
    case 502:
      return "Lookup failed—try again";
    case 504:
      return "Request timed out";
    default:
      return "Request failed—try again";
  }
}

export async function fetchWords(
  trimmedQuery: string,
  signal: AbortSignal,
): Promise<FetchWordsResult> {
  const requestBody: WordsRequest = { query: trimmedQuery };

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
    return { kind: "error", message: "Network error" };
  }

  if (
    response.type === "opaqueredirect" ||
    response.status === 401 ||
    response.status === 403
  ) {
    return { kind: "session_expired" };
  }

  if (!response.ok) {
    return { kind: "error", message: mapStatusToErrorMessage(response.status) };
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
    return { kind: "error", message: "Request failed—try again" };
  }

  if (signal.aborted) {
    return { kind: "aborted" };
  }

  if (!isWordsResponse(responseBody)) {
    return { kind: "error", message: "Request failed—try again" };
  }

  return { kind: "ok", response: responseBody };
}
