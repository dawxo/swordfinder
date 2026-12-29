import type { ReplacementWord } from "../../shared/contract";
import {
  type CopyFeedbackState,
  formatCopyLabel,
  isCopyTargetOk,
} from "../copyFeedback";

interface PhraseResultsProps {
  words: ReplacementWord[];
  expandedWordIndex: number | null;
  copyFeedback: CopyFeedbackState | null;
  onCopyWord: (wordIndex: number, wordText: string) => void;
}

export default function PhraseResults({
  words,
  expandedWordIndex,
  copyFeedback,
  onCopyWord,
}: PhraseResultsProps) {
  return (
    <ul>
      {words.map((replacement, wordIndex) => {
        const targetKey = `row-${wordIndex}`;
        const rowClassName = [
          "row",
          isCopyTargetOk(copyFeedback, targetKey) ? "ok" : "",
          expandedWordIndex === wordIndex ? "open" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <li key={replacement.word}>
            <button
              type="button"
              className={rowClassName}
              data-w={wordIndex}
              aria-label={`Copy ${replacement.word}. ${replacement.meaning}`}
              onClick={() => onCopyWord(wordIndex, replacement.word)}
            >
              <b>{replacement.word}</b>
              <span className="note">
                {formatCopyLabel(copyFeedback, targetKey)}
              </span>
              <span className="mean">
                <span>{replacement.meaning}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
