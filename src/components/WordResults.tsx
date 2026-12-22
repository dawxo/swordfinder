import { type Ref, useId, useImperativeHandle } from "react";
import type { WordsResponse } from "../../shared/contract";
import { getToastDuration, useCopyFeedback } from "../useCopyFeedback";
import { usePillNavigation } from "../usePillNavigation";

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

export interface WordResultsHandle {
  focusActivePill: () => boolean;
}

export interface WordResultsProps {
  ref?: Ref<WordResultsHandle>;
  response: WordsResponse | null;
  isLoading: boolean;
  errorMessage: string | null;
  onFocusInput: () => void;
}

interface WordCategoryListProps {
  ref?: Ref<WordResultsHandle>;
  response: WordsResponse;
  onFocusInput: () => void;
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

function WordCategoryList({
  ref,
  response,
  onFocusInput,
}: WordCategoryListProps) {
  const copyHintId = useId();
  const { copyFeedback, copyAnnouncement, copyWord } = useCopyFeedback();

  let totalPillCount = 0;
  const indexedCategories = response.categories.map((category) => ({
    key: `${category.tone}:${category.words.join(",")}`,
    tone: category.tone,
    pills: category.words.map((word) => {
      const pillIndex = totalPillCount;
      totalPillCount += 1;
      return { word, pillIndex };
    }),
  }));

  const {
    activePillIndex,
    focusActivePill,
    getPillRef,
    handlePillFocus,
    handlePillKeyDown,
  } = usePillNavigation({ pillCount: totalPillCount, onFocusInput });

  useImperativeHandle(ref, () => ({ focusActivePill }), [focusActivePill]);

  return (
    <div className="results">
      <p className="sr-only" role="status" aria-live="polite">
        {copyAnnouncement}
      </p>
      <span id={copyHintId} className="sr-only">
        Copy
      </span>
      {response.note && <p className="status note">{response.note}</p>}
      {indexedCategories.map((category) => (
        <section className="tone-group" key={category.key}>
          <h2 className="tone-label">{category.tone}</h2>
          <ul className="word-list">
            {category.pills.map(({ word, pillIndex }) => {
              const activeToast =
                copyFeedback?.word === word ? copyFeedback : null;
              return (
                <li key={word} className="word-item">
                  <button
                    ref={getPillRef(pillIndex)}
                    type="button"
                    className="word-pill"
                    tabIndex={pillIndex === activePillIndex ? 0 : -1}
                    aria-describedby={copyHintId}
                    data-copied={
                      activeToast?.status === "copied" ? "true" : undefined
                    }
                    onFocus={() => handlePillFocus(pillIndex)}
                    onClick={(event) => {
                      void copyWord(word, event.currentTarget);
                    }}
                    onKeyDown={(event) => handlePillKeyDown(event, pillIndex)}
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
  ref,
  response,
  isLoading,
  errorMessage,
  onFocusInput,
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

    return (
      <WordCategoryList
        ref={ref}
        response={response}
        onFocusInput={onFocusInput}
      />
    );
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
