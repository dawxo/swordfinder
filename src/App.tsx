import { type SubmitEvent, useState } from "react";
import type {
  ApiErrorResponse,
  EchoResponse,
  WordsRequest,
} from "../shared/contract";
import "./App.css";

function isEchoResponse(candidate: unknown): candidate is EchoResponse {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    "echo" in candidate &&
    typeof candidate.echo === "string"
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
  const [echoedQuery, setEchoedQuery] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) {
      return;
    }

    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setEchoedQuery(null);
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
        setEchoedQuery(null);
        setErrorMessage(
          isApiErrorResponse(responseBody)
            ? responseBody.error
            : `Request failed (${response.status})`,
        );
        return;
      }

      if (isEchoResponse(responseBody)) {
        setEchoedQuery(responseBody.echo);
      } else {
        setEchoedQuery(null);
        setErrorMessage("Unexpected response");
      }
    } catch {
      setEchoedQuery(null);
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
      {echoedQuery !== null && (
        <p className="status result">Echoed: {echoedQuery}</p>
      )}
    </main>
  );
}
