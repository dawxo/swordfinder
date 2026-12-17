import { type SubmitEvent, useState } from "react";
import type {
  ApiErrorResponse,
  WordCategory,
  WordsRequest,
  WordsResponse,
} from "../shared/contract";
import "./App.css";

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

function isApiErrorResponse(candidate: unknown): candidate is ApiErrorResponse {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    "error" in candidate &&
    typeof candidate.error === "string"
  );
}

export default function App() {
  const [query, setQuery] = useState("");
  const [wordsResponse, setWordsResponse] = useState<WordsResponse | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) {
      return;
    }

    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setWordsResponse(null);
      setErrorMessage("Enter a word or phrase");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const requestBody: WordsRequest = { query: trimmedQuery };
      const response = await fetch("/api/words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      const responseBody: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setWordsResponse(null);
        setErrorMessage(
          isApiErrorResponse(responseBody)
            ? `${response.status}: ${responseBody.error}`
            : `Request failed (${response.status})`,
        );
        return;
      }

      if (isWordsResponse(responseBody)) {
        setWordsResponse(responseBody);
      } else {
        setWordsResponse(null);
        setErrorMessage("Unexpected response");
      }
    } catch {
      setWordsResponse(null);
      setErrorMessage("Network error");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app">
      <h1 className="title">swordfinder</h1>
      <form className="search-form" onSubmit={handleSubmit}>
        <input
          aria-label="Weak word or short phrase"
          className="search-input"
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="weak word or phrase"
        />
        <button
          className="submit-button"
          type="submit"
          aria-busy={isLoading}
          disabled={isLoading}
        >
          {isLoading ? "..." : "Go"}
        </button>
      </form>
      {errorMessage && (
        <p className="status error" role="alert">
          {errorMessage}
        </p>
      )}
      {wordsResponse !== null && (
        <pre className="raw-json">{JSON.stringify(wordsResponse, null, 2)}</pre>
      )}
    </main>
  );
}
