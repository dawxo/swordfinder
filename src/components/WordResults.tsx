import { useId } from "react";
import type { WordsResponse } from "../../shared/contract";
import { getToastDuration, useCopyFeedback } from "../useCopyFeedback";

const SKELETON_GROUPS = [
  {
    id: "group-a",
    labelWidth: "4.5rem",
    pills: [
      { id: "a1", width: "5rem" },
      { id: "a2", width: "6.25rem" },
      { id: "a3", width: "4.5rem" },
    ],
  },
  {
    id: "group-b",
    labelWidth: "5.5rem",
    pills: [
      { id: "b1", width: "6rem" },
      { id: "b2", width: "4.75rem" },
      { id: "b3", width: "5.5rem" },
    ],
  },
  {
    id: "group-c",
    labelWidth: "4.5rem",
    pills: [
      { id: "c1", width: "5.25rem" },
      { id: "c2", width: "6rem" },
      { id: "c3", width: "4.75rem" },
    ],
  },
] as const;

export interface WordResultsProps {
  response: WordsResponse | null;
  isLoading: boolean;
  errorMessage: string | null;
}

interface WordCategoryListProps {
  response: WordsResponse;
}

function getStatusAnnouncement(
  isLoading: boolean,
  response: WordsResponse | null,
): string {
  if (isLoading) {
    return "Finding stronger words";
  }

  if (response === null) {
    return "";
  }

  if (response.categories.length === 0) {
    return response.note || "No replacements found.";
  }

  const totalWords = response.categories.reduce(
    (count, category) => count + category.words.length,
    0,
  );
  const noun = totalWords === 1 ? "replacement" : "replacements";
  return `${totalWords} ${noun} found`;
}

function WordCategoryList({ response }: WordCategoryListProps) {
  const copyHintId = useId();
  const { copyFeedback, copyAnnouncement, copyWord } = useCopyFeedback();

  return (
    <div className="results">
      <p className="sr-only" role="status" aria-live="polite">
        {copyAnnouncement}
      </p>
      <span id={copyHintId} className="sr-only">
        Copy
      </span>
      {response.note && <p className="status note">{response.note}</p>}
      {response.categories.map((category) => (
        <section
          className="tone-group"
          key={`${category.tone}:${category.words.join(",")}`}
        >
          <h2 className="tone-label">{category.tone}</h2>
          <ul className="word-list">
            {category.words.map((word) => {
              const activeToast =
                copyFeedback?.word === word ? copyFeedback : null;
              return (
                <li key={word} className="word-item">
                  <button
                    type="button"
                    className="word-pill"
                    aria-describedby={copyHintId}
                    data-copied={
                      activeToast?.status === "copied" ? "true" : undefined
                    }
                    onClick={(event) => {
                      void copyWord(word, event.currentTarget);
                    }}
                  >
                    {word}
                  </button>
                  {activeToast && (
                    <span
                      key={activeToast.copyId}
                      className="copy-toast"
                      data-align={activeToast.align}
                      data-status={activeToast.status}
                      style={{
                        animationDuration: `${getToastDuration(activeToast.status)}ms`,
                      }}
                      aria-hidden="true"
                    >
                      {activeToast.status === "copied"
                        ? "Copied"
                        : "Copy failed"}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function WordResults({
  response,
  isLoading,
  errorMessage,
}: WordResultsProps) {
  const statusAnnouncement = getStatusAnnouncement(isLoading, response);

  function renderContent() {
    if (isLoading) {
      return (
        <div className="skeleton-list" aria-hidden="true">
          {SKELETON_GROUPS.map((group) => (
            <div className="skeleton-group" key={group.id}>
              <div
                className="skeleton-label"
                style={{ width: group.labelWidth }}
              />
              <div className="word-list">
                {group.pills.map((pill) => (
                  <div
                    className="skeleton-pill"
                    key={pill.id}
                    style={{ width: pill.width }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (errorMessage) {
      return (
        <p className="status error" role="alert">
          {errorMessage}
        </p>
      );
    }

    if (response === null) {
      return null;
    }

    if (response.categories.length === 0) {
      return (
        <p className="status note">
          {response.note || "No replacements found."}
        </p>
      );
    }

    return <WordCategoryList response={response} />;
  }

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </p>
      <div className="results-region" aria-busy={isLoading}>
        {renderContent()}
      </div>
    </>
  );
}
