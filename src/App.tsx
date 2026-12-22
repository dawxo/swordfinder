import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_QUERY_LENGTH, type WordsResponse } from "../shared/contract";
import "./App.css";
import { fetchWords } from "./api";
import SearchForm from "./components/SearchForm";
import WordResults, { type WordResultsHandle } from "./components/WordResults";

export default function App() {
  const [query, setQuery] = useState("");
  const [wordsResponse, setWordsResponse] = useState<WordsResponse | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const wordResultsRef = useRef<WordResultsHandle | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);
  const inFlightQueryRef = useRef<string | null>(null);
  const hasResettableState =
    query.length > 0 ||
    wordsResponse !== null ||
    errorMessage !== null ||
    isLoading;
  const hasResettableStateRef = useRef(hasResettableState);

  useEffect(() => {
    hasResettableStateRef.current = hasResettableState;
  }, [hasResettableState]);

  const abortActiveRequest = useCallback(() => {
    if (activeControllerRef.current !== null) {
      activeControllerRef.current.abort();
      activeControllerRef.current = null;
    }
    inFlightQueryRef.current = null;
  }, []);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const focusResults = useCallback(() => {
    return wordResultsRef.current?.focusActivePill() ?? false;
  }, []);

  async function runSearch(rawQuery: string) {
    const trimmedQuery = rawQuery.trim();

    // Ignore repeated submits (e.g. holding Enter) for the same in-flight query.
    if (
      activeControllerRef.current !== null &&
      inFlightQueryRef.current === trimmedQuery
    ) {
      return;
    }

    abortActiveRequest();

    if (trimmedQuery.length === 0) {
      setIsLoading(false);
      setWordsResponse(null);
      setErrorMessage("Enter a word or phrase");
      return;
    }

    if (trimmedQuery.length > MAX_QUERY_LENGTH) {
      setIsLoading(false);
      setWordsResponse(null);
      setErrorMessage(`Max ${MAX_QUERY_LENGTH} characters`);
      return;
    }

    const controller = new AbortController();
    activeControllerRef.current = controller;
    inFlightQueryRef.current = trimmedQuery;

    setIsLoading(true);
    setErrorMessage(null);
    setWordsResponse(null);

    const result = await fetchWords(trimmedQuery, controller.signal);

    if (
      result.kind === "aborted" ||
      activeControllerRef.current !== controller
    ) {
      return;
    }

    activeControllerRef.current = null;
    inFlightQueryRef.current = null;

    switch (result.kind) {
      case "ok":
        setIsLoading(false);
        setWordsResponse(result.response);
        return;
      case "error":
        setIsLoading(false);
        setErrorMessage(result.message);
        return;
      case "session_expired":
        window.location.reload();
        return;
    }
  }

  useEffect(() => {
    inputRef.current?.focus();

    return () => {
      abortActiveRequest();
    };
  }, [abortActiveRequest]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key === "/") {
        if (inputRef.current && document.activeElement !== inputRef.current) {
          event.preventDefault();
          inputRef.current.focus();
        }
        return;
      }

      if (event.key !== "Escape") {
        return;
      }

      const isInputFocused = document.activeElement === inputRef.current;

      if (!hasResettableStateRef.current && isInputFocused) {
        return;
      }

      event.preventDefault();
      abortActiveRequest();
      setQuery("");
      setWordsResponse(null);
      setErrorMessage(null);
      setIsLoading(false);
      inputRef.current?.focus();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [abortActiveRequest]);

  function handleSubmit() {
    void runSearch(query);
  }

  return (
    <main className="app">
      <h1 className="title">swordfinder</h1>
      <SearchForm
        query={query}
        inputRef={inputRef}
        onQueryChange={setQuery}
        onSubmit={handleSubmit}
        onFocusResults={focusResults}
      />
      <WordResults
        ref={wordResultsRef}
        response={wordsResponse}
        isLoading={isLoading}
        errorMessage={errorMessage}
        onFocusInput={focusInput}
      />
    </main>
  );
}
