import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_QUERY_LENGTH, type WordsResponse } from "../shared/contract";
import "./App.css";
import { fetchWords } from "./api";
import SearchForm from "./components/SearchForm";
import WordResults, { type WordResultsHandle } from "./components/WordResults";

function readInitialUrlQuery(): string {
  const rawParam = new URLSearchParams(window.location.search).get("q");
  return rawParam ? rawParam.trim() : "";
}

function syncUrlQuery(trimmedQuery: string | null): void {
  const currentUrl = new URL(window.location.href);
  if (trimmedQuery) {
    currentUrl.searchParams.set("q", trimmedQuery);
  } else {
    currentUrl.searchParams.delete("q");
  }
  const nextRelativeUrl = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
  const currentRelativeUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextRelativeUrl !== currentRelativeUrl) {
    window.history.replaceState(null, "", nextRelativeUrl);
  }
}

export default function App() {
  const [query, setQuery] = useState(readInitialUrlQuery);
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

  const runSearch = useCallback(
    async (rawQuery: string, options?: { allowSessionReload?: boolean }) => {
      const trimmedQuery = rawQuery.trim();
      const allowSessionReload = options?.allowSessionReload ?? true;

      // Ignore repeated submits (e.g. holding Enter) for the same in-flight query.
      if (
        activeControllerRef.current !== null &&
        inFlightQueryRef.current === trimmedQuery
      ) {
        return;
      }

      abortActiveRequest();

      if (trimmedQuery.length === 0) {
        syncUrlQuery(null);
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

      syncUrlQuery(trimmedQuery);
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
          if (allowSessionReload) {
            window.location.reload();
            return;
          }
          setIsLoading(false);
          setErrorMessage("Access denied—reload page");
          return;
      }
    },
    [abortActiveRequest],
  );

  useEffect(() => {
    inputRef.current?.focus();

    const initialQuery = readInitialUrlQuery();
    if (initialQuery) {
      void runSearch(initialQuery, { allowSessionReload: false });
    }

    return () => {
      abortActiveRequest();
    };
  }, [abortActiveRequest, runSearch]);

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

      const hasContentToClear =
        hasResettableStateRef.current ||
        new URLSearchParams(window.location.search).has("q");
      const isInputFocused = document.activeElement === inputRef.current;

      if (!hasContentToClear && isInputFocused) {
        return;
      }

      event.preventDefault();
      abortActiveRequest();
      syncUrlQuery(null);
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
