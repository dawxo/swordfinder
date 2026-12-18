import type { WordsResponse } from "../../shared/contract";

const SKELETON_GROUPS = [
  { id: "group-a", pills: ["a1", "a2", "a3"] },
  { id: "group-b", pills: ["b1", "b2", "b3"] },
  { id: "group-c", pills: ["c1", "c2", "c3"] },
] as const;

export interface WordResultsProps {
  response: WordsResponse | null;
  isLoading: boolean;
  errorMessage: string | null;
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
              <div className="skeleton-label" />
              <div className="word-list">
                {group.pills.map((pillId) => (
                  <div className="skeleton-pill" key={pillId} />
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
      <div className="results">
        {response.note && <p className="status note">{response.note}</p>}
        {response.categories.map((category) => (
          <section
            className="tone-group"
            key={`${category.tone}:${category.words.join(",")}`}
          >
            <h2 className="tone-label">{category.tone}</h2>
            <ul className="word-list">
              {category.words.map((word) => (
                <li key={word} className="word-pill">
                  {word}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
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
