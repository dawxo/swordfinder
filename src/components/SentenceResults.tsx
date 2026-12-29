import type { FocusEvent } from "react";
import type { WeakPhraseMatch } from "../../shared/contract";
import {
  type CopyFeedbackState,
  formatCopyLabel,
  isCopyTargetOk,
} from "../copyFeedback";
import type { TextSegment } from "../textSegments";

interface SentenceResultsProps {
  segments: TextSegment[];
  matches: WeakPhraseMatch[];
  pickedWordIndices: number[];
  activeMatchIndex: number;
  previewWordIndex: number | null;
  isTouchDevice: boolean;
  isKeyboardNav: boolean;
  copyFeedback: CopyFeedbackState | null;
  onSelectSlot: (slotIndex: number) => void;
  onSelectOption: (optionIndex: number) => void;
  onPreviewOption: (optionIndex: number | null) => void;
  onCopySentence: () => void;
}

export default function SentenceResults({
  segments,
  matches,
  pickedWordIndices,
  activeMatchIndex,
  previewWordIndex,
  isTouchDevice,
  isKeyboardNav,
  copyFeedback,
  onSelectSlot,
  onSelectOption,
  onPreviewOption,
  onCopySentence,
}: SentenceResultsProps) {
  const activeMatch = matches[activeMatchIndex];
  if (!activeMatch) {
    return null;
  }

  const displayedOptionIndex =
    previewWordIndex ?? pickedWordIndices[activeMatchIndex] ?? 0;
  const activeMeaning = activeMatch.words[displayedOptionIndex]?.meaning ?? "";

  function handleOptionFocus(
    event: FocusEvent<HTMLButtonElement>,
    optionIndex: number,
  ) {
    if (event.currentTarget.matches(":focus-visible")) {
      onPreviewOption(optionIndex);
    }
  }

  return (
    <>
      <p className="fixed">
        {segments.map((segment) => {
          if (segment.kind === "text") {
            return (
              <span key={`text-${segment.startOffset}`}>{segment.value}</span>
            );
          }

          const isCurrentSlot = segment.matchIndex === activeMatchIndex;
          const chosenWordIndex =
            isCurrentSlot && previewWordIndex !== null
              ? previewWordIndex
              : (pickedWordIndices[segment.matchIndex] ?? 0);
          const swapText =
            segment.match.words[chosenWordIndex]?.swap ?? segment.match.weak;

          if (matches.length > 1) {
            return (
              <button
                key={`match-${segment.matchIndex}`}
                type="button"
                data-f={segment.matchIndex}
                aria-pressed={isCurrentSlot}
                onClick={() => onSelectSlot(segment.matchIndex)}
              >
                {swapText}
              </button>
            );
          }

          return <b key={`match-${segment.matchIndex}`}>{swapText}</b>;
        })}
      </p>

      <fieldset
        className="opts"
        onMouseLeave={() => {
          if (!isTouchDevice && !isKeyboardNav && previewWordIndex !== null) {
            onPreviewOption(null);
          }
        }}
      >
        <legend className="sr">Other words</legend>
        {activeMatch.words.map((replacement, optionIndex) => (
          <button
            key={replacement.word}
            type="button"
            data-o={optionIndex}
            aria-pressed={optionIndex === pickedWordIndices[activeMatchIndex]}
            onClick={() => onSelectOption(optionIndex)}
            onMouseEnter={() => {
              if (!isTouchDevice && !isKeyboardNav) {
                onPreviewOption(optionIndex);
              }
            }}
            onFocus={(event) => handleOptionFocus(event, optionIndex)}
            onBlur={() => onPreviewOption(null)}
          >
            {replacement.word}
          </button>
        ))}
      </fieldset>

      <div className="foot">
        <button
          type="button"
          id="copy"
          className={isCopyTargetOk(copyFeedback, "copy") ? "ok" : undefined}
          onClick={onCopySentence}
        >
          {formatCopyLabel(copyFeedback, "copy")}
        </button>
        <span>{activeMeaning}</span>
      </div>
    </>
  );
}
