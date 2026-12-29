import {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MAX_TEXT_LENGTH } from "../shared/contract";
import "./App.css";
import { getCachedLookup, type LookupResult, lookupWords } from "./api";
import {
  findLocalMatches,
  isPartwayThroughCommonPhrase,
} from "./commonPhrases";
import PhraseResults from "./components/PhraseResults";
import SentenceResults from "./components/SentenceResults";
import type { CopyFeedbackState } from "./copyFeedback";
import { fitPhraseWordSize, resizeTextarea } from "./fitTypography";
import {
  buildFixedSentence,
  cutTextSegments,
  getDefaultPickIndex,
  getMatchedPhrases,
  isPhraseMode,
  type TextSegment,
} from "./textSegments";
import { useInputModality } from "./useInputModality";
import { useTheme } from "./useTheme";

const LONG_INPUT_THRESHOLD = 26;
const COPY_FEEDBACK_DURATION_MS = 2000;
const RESULT_BUTTON_SELECTOR = "[data-w], [data-o], #copy";
const SENTENCE_LIKE_PATTERN = /\s\S+\s\S+\s/;

function isSentenceLike(text: string): boolean {
  return SENTENCE_LIKE_PATTERN.test(text);
}

function formatKeyPrompt(isTouchDevice: boolean): string {
  return isTouchDevice ? "the search key" : "Enter";
}

function getLookupErrorMessage(
  errorKind: Exclude<LookupResult["kind"], "ok" | "aborted">,
  isTouchDevice: boolean,
): string {
  switch (errorKind) {
    case "rate_limited":
      return "Too many lookups just now. Try again in a minute.";
    case "safety_blocked":
      return "Blocked by safety filter.";
    case "session_expired":
      return "Session expired. Reload to sign in.";
    case "error":
      return `The lookup didn\u2019t work. Press ${formatKeyPrompt(isTouchDevice)} to try again.`;
  }
}

function isTextareaCaretAtEnd(textarea: HTMLTextAreaElement | null): boolean {
  return (
    textarea !== null &&
    textarea.selectionStart === textarea.value.length &&
    textarea.selectionEnd === textarea.value.length
  );
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === "dark" ? "light" : "dark";
  const [inputText, setInputText] = useState("");
  const [segments, setSegments] = useState<TextSegment[]>([]);
  const [pickedWordIndices, setPickedWordIndices] = useState<number[]>([]);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [previewWordIndex, setPreviewWordIndex] = useState<number | null>(null);
  const [expandedWordIndex, setExpandedWordIndex] = useState<number | null>(
    null,
  );
  const [hintText, setHintText] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedbackState | null>(
    null,
  );

  const isTouchDevice = useMemo(
    () => window.matchMedia("(hover: none)").matches,
    [],
  );
  const matches = useMemo(() => getMatchedPhrases(segments), [segments]);
  const phraseMode = useMemo(() => isPhraseMode(segments), [segments]);
  const phraseMatch = phraseMode ? matches[0] : undefined;
  const isLongInput =
    inputText.length > LONG_INPUT_THRESHOLD || inputText.includes("\n");
  const hasSentenceResults = matches.length > 0 && !phraseMode;

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);
  const activeLookupRef = useRef<AbortController | null>(null);
  const inFlightTextRef = useRef<string | null>(null);
  const lastTrimmedTextRef = useRef("");
  const copyTimerRef = useRef<number | null>(null);
  const copyGenerationRef = useRef(0);

  const handleEnterKeyboardNav = useCallback(() => {
    setPreviewWordIndex(null);
  }, []);

  const handleExitKeyboardNav = useCallback((event: PointerEvent) => {
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLButtonElement &&
      resultsRef.current?.contains(activeElement) &&
      activeElement.matches(RESULT_BUTTON_SELECTOR)
    ) {
      activeElement.blur();
    }

    const hoveredOption =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>("[data-o]")
        : null;
    if (hoveredOption?.dataset.o !== undefined) {
      setPreviewWordIndex(Number(hoveredOption.dataset.o));
    }
  }, []);

  const { isKeyboardNav, isKeyboardNavRef, enterKeyboardNav, exitKeyboardNav } =
    useInputModality({
      onEnterKeyboardNav: handleEnterKeyboardNav,
      onExitKeyboardNav: handleExitKeyboardNav,
    });

  const showStatus = useCallback((message: string) => {
    setHintText(message);
    setAnnouncement(message);
  }, []);

  const clearCopyFeedback = useCallback(() => {
    copyGenerationRef.current += 1;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopyFeedback(null);
  }, []);

  const abortActiveLookup = useCallback(() => {
    if (activeLookupRef.current !== null) {
      activeLookupRef.current.abort();
      activeLookupRef.current = null;
    }
    inFlightTextRef.current = null;
  }, []);

  const fitLayout = useCallback(() => {
    fitPhraseWordSize(resultsRef.current, phraseMatch !== undefined);
    resizeTextarea(textareaRef.current, inputText);
  }, [inputText, phraseMatch]);

  useLayoutEffect(() => {
    fitLayout();
  }, [fitLayout]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleResize = () => fitLayout();
    window.addEventListener("resize", handleResize);

    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) {
        fitLayout();
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleResize);
    };
  }, [fitLayout]);

  useEffect(() => {
    return () => {
      abortActiveLookup();
      clearCopyFeedback();
      document.documentElement.style.removeProperty("--big");
    };
  }, [abortActiveLookup, clearCopyFeedback]);

  const applySegments = useCallback((nextSegments: TextSegment[]) => {
    const nextMatches = getMatchedPhrases(nextSegments);
    setSegments(nextSegments);
    setPickedWordIndices(nextMatches.map(getDefaultPickIndex));
    setActiveMatchIndex(0);
    setPreviewWordIndex(null);
    setExpandedWordIndex(null);
  }, []);

  const copyToClipboard = useCallback(
    async (textToCopy: string, targetKey: string) => {
      clearCopyFeedback();
      setAnnouncement("");
      const requestGeneration = copyGenerationRef.current;

      let succeeded = true;
      try {
        await navigator.clipboard.writeText(textToCopy);
      } catch {
        succeeded = false;
      }

      if (copyGenerationRef.current !== requestGeneration) {
        return;
      }

      setCopyFeedback({ targetKey, ok: succeeded });
      setAnnouncement(
        succeeded ? `Copied ${textToCopy}` : "Couldn\u2019t copy",
      );

      copyTimerRef.current = window.setTimeout(() => {
        setCopyFeedback(null);
        setAnnouncement("");
        copyTimerRef.current = null;
      }, COPY_FEEDBACK_DURATION_MS);
    },
    [clearCopyFeedback],
  );

  const handleInputChange = useCallback(
    (nextText: string) => {
      const trimmedText = nextText.trim();
      setInputText(nextText);

      // Ignore whitespace-only edits (e.g. trailing space) so lookups and picks stay intact.
      if (trimmedText === lastTrimmedTextRef.current) {
        return;
      }
      lastTrimmedTextRef.current = trimmedText;

      abortActiveLookup();
      setIsLoading(false);
      clearCopyFeedback();

      if (trimmedText.length === 0) {
        setHintText("");
        applySegments([]);
        return;
      }

      const cachedMatches = getCachedLookup(trimmedText);
      const cachedSegments =
        cachedMatches && cachedMatches.length > 0
          ? cutTextSegments(trimmedText, cachedMatches)
          : [];
      const hasUsableCache = getMatchedPhrases(cachedSegments).length > 0;
      const nextSegments = hasUsableCache
        ? cachedSegments
        : cutTextSegments(nextText, findLocalMatches(nextText));
      const nextMatches = getMatchedPhrases(nextSegments);
      const nextIsPhrase = isPhraseMode(nextSegments);

      applySegments(nextSegments);

      const keyPrompt = formatKeyPrompt(isTouchDevice);
      if (nextMatches.length > 0) {
        setHintText(
          cachedMatches !== undefined || nextIsPhrase
            ? ""
            : `Press ${keyPrompt} to check the rest.`,
        );
      } else if (isPartwayThroughCommonPhrase(nextText)) {
        setHintText("");
      } else {
        setHintText(`Press ${keyPrompt} to look this up.`);
      }
    },
    [abortActiveLookup, applySegments, clearCopyFeedback, isTouchDevice],
  );

  const handleReset = useCallback(() => {
    handleInputChange("");
    textareaRef.current?.focus();
  }, [handleInputChange]);

  const applyLookupSuccess = useCallback(
    (
      trimmedText: string,
      serverMatches: Extract<LookupResult, { kind: "ok" }>["matches"],
    ) => {
      const nextSegments = cutTextSegments(trimmedText, serverMatches);
      if (getMatchedPhrases(nextSegments).length > 0) {
        clearCopyFeedback();
        applySegments(nextSegments);
        setHintText("");
        setAnnouncement("Words found");
        if (isTouchDevice) {
          textareaRef.current?.blur();
        }
        return;
      }

      if (matches.length > 0) {
        setHintText("");
        setAnnouncement("No additional words found");
        return;
      }

      const emptyMessage = isSentenceLike(trimmedText)
        ? "Nothing weak in that sentence."
        : `No stronger words for \u201c${trimmedText}\u201d. Check the spelling, or try a shorter phrase.`;
      showStatus(emptyMessage);
    },
    [
      applySegments,
      clearCopyFeedback,
      isTouchDevice,
      matches.length,
      showStatus,
    ],
  );

  const handleSubmitLookup = useCallback(async () => {
    const trimmedText = inputText.trim();
    if (trimmedText.length === 0) {
      return;
    }

    // Ignore duplicate submits while the exact same lookup is already in flight.
    if (
      activeLookupRef.current !== null &&
      inFlightTextRef.current === trimmedText
    ) {
      return;
    }

    abortActiveLookup();
    const controller = new AbortController();
    activeLookupRef.current = controller;
    inFlightTextRef.current = trimmedText;

    setIsLoading(true);
    setHintText(
      matches.length > 0 && !phraseMode
        ? "Checking the rest of it\u2026"
        : "Looking\u2026",
    );
    setAnnouncement("Looking");

    const lookupResult = await lookupWords(trimmedText, controller.signal, {
      bypassCache: true,
    });
    if (
      activeLookupRef.current !== controller ||
      lookupResult.kind === "aborted"
    ) {
      return;
    }

    activeLookupRef.current = null;
    inFlightTextRef.current = null;
    setIsLoading(false);

    if (lookupResult.kind === "ok") {
      applyLookupSuccess(trimmedText, lookupResult.matches);
      return;
    }

    showStatus(getLookupErrorMessage(lookupResult.kind, isTouchDevice));
  }, [
    abortActiveLookup,
    applyLookupSuccess,
    inputText,
    isTouchDevice,
    matches.length,
    phraseMode,
    showStatus,
  ]);

  const getResultButtons = useCallback((): HTMLButtonElement[] => {
    return Array.from(
      resultsRef.current?.querySelectorAll<HTMLButtonElement>(
        RESULT_BUTTON_SELECTOR,
      ) ?? [],
    );
  }, []);

  const findHoveredResultIndex = useCallback(
    (resultButtons: HTMLButtonElement[]): number => {
      if (isKeyboardNavRef.current) {
        return -1;
      }
      return resultButtons.findIndex((button) => button.matches(":hover"));
    },
    [isKeyboardNavRef],
  );

  useEffect(() => {
    function handleWindowKeyDown(event: globalThis.KeyboardEvent) {
      if (event.isComposing || event.defaultPrevented) {
        return;
      }

      if (event.key === "Escape") {
        enterKeyboardNav();
        handleReset();
        return;
      }

      const hasModifier = event.metaKey || event.ctrlKey || event.altKey;
      const activeElement = document.activeElement;
      const resultButtons = getResultButtons();
      const focusedIndex =
        activeElement instanceof HTMLButtonElement
          ? resultButtons.indexOf(activeElement)
          : -1;

      if (!hasModifier && event.key === "Tab") {
        enterKeyboardNav();
        return;
      }

      if (!hasModifier && event.key === "Enter" && focusedIndex >= 0) {
        event.preventDefault();
        return;
      }

      if (
        !hasModifier &&
        !event.shiftKey &&
        event.key === " " &&
        (!(activeElement instanceof HTMLButtonElement) ||
          focusedIndex >= 0 ||
          activeElement.matches("[data-f]"))
      ) {
        const isEditingMidText =
          activeElement === textareaRef.current &&
          !isTextareaCaretAtEnd(textareaRef.current);

        if (!isEditingMidText) {
          const hoveredIndex = findHoveredResultIndex(resultButtons);
          if (hoveredIndex >= 0) {
            event.preventDefault();
            // Blur a previously clicked button so Space keyup can't activate it in Firefox.
            if (
              activeElement instanceof HTMLButtonElement &&
              activeElement !== resultButtons[hoveredIndex]
            ) {
              activeElement.blur();
            }
            if (!event.repeat) {
              resultButtons[hoveredIndex]?.click();
            }
            return;
          }
        }
      }

      if (!hasModifier && !event.shiftKey && /^Arrow/.test(event.key)) {
        const anchorIndex =
          focusedIndex >= 0
            ? focusedIndex
            : activeElement !== textareaRef.current
              ? findHoveredResultIndex(resultButtons)
              : -1;

        if (anchorIndex >= 0) {
          event.preventDefault();
          enterKeyboardNav();
          const nextIndex =
            anchorIndex + (/Down|Right/.test(event.key) ? 1 : -1);
          if (nextIndex < 0) {
            textareaRef.current?.focus();
          } else {
            resultButtons[
              Math.min(nextIndex, resultButtons.length - 1)
            ]?.focus();
          }
          return;
        }

        if (
          activeElement !== textareaRef.current &&
          event.key === "ArrowDown" &&
          resultButtons.length > 0
        ) {
          event.preventDefault();
          enterKeyboardNav();
          resultButtons[0]?.focus();
          return;
        }
      }

      if (
        !hasModifier &&
        activeElement !== textareaRef.current &&
        event.key === "/"
      ) {
        event.preventDefault();
        enterKeyboardNav();
        textareaRef.current?.focus();
        return;
      }

      if (
        !hasModifier &&
        activeElement !== textareaRef.current &&
        event.key.length === 1 &&
        event.key !== " "
      ) {
        enterKeyboardNav();
        textareaRef.current?.focus();
      }
    }

    function handleWindowClick(event: MouseEvent) {
      if (event.detail > 0) {
        exitKeyboardNav();
      }
      if (isTouchDevice) {
        return;
      }
      const target = event.target;
      if (
        target instanceof Element &&
        !target.closest("button, textarea, p") &&
        !String(window.getSelection())
      ) {
        textareaRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleWindowKeyDown);
    window.addEventListener("click", handleWindowClick);
    return () => {
      window.removeEventListener("keydown", handleWindowKeyDown);
      window.removeEventListener("click", handleWindowClick);
    };
  }, [
    enterKeyboardNav,
    exitKeyboardNav,
    findHoveredResultIndex,
    getResultButtons,
    handleReset,
    isTouchDevice,
  ]);

  function handleTextareaChange(event: ChangeEvent<HTMLTextAreaElement>) {
    enterKeyboardNav();
    handleInputChange(event.target.value);
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      enterKeyboardNav();
      if (!event.repeat) {
        void handleSubmitLookup();
      }
      return;
    }

    const hasModifier =
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
    if (hasModifier || matches.length === 0) {
      return;
    }

    const caretAtEnd = isTextareaCaretAtEnd(event.currentTarget);

    if (event.key === "ArrowDown" && caretAtEnd) {
      const resultButtons = getResultButtons();
      if (resultButtons.length === 0) {
        return;
      }
      const hoveredIndex = findHoveredResultIndex(resultButtons);
      const targetIndex =
        hoveredIndex >= 0
          ? Math.min(hoveredIndex + 1, resultButtons.length - 1)
          : 0;
      event.preventDefault();
      event.stopPropagation();
      enterKeyboardNav();
      resultButtons[targetIndex]?.focus();
      return;
    }

    if (event.key === "ArrowUp" && caretAtEnd && !inputText.includes("\n")) {
      const resultButtons = getResultButtons();
      const hoveredIndex = findHoveredResultIndex(resultButtons);
      if (hoveredIndex > 0) {
        event.preventDefault();
        event.stopPropagation();
        enterKeyboardNav();
        resultButtons[hoveredIndex - 1]?.focus();
      }
    }
  }

  function handleThemeToggleClick(event: ReactMouseEvent<HTMLButtonElement>) {
    // Blur after a pointer click so a subsequent Spacebar press doesn't re-toggle the theme.
    if (event.detail > 0) {
      event.currentTarget.blur();
    }
    toggleTheme();
  }

  function handlePhraseWordClick(wordIndex: number, wordText: string) {
    if (isTouchDevice) {
      setExpandedWordIndex(wordIndex);
    }
    void copyToClipboard(wordText, `row-${wordIndex}`);
  }

  function handleSentenceSlotClick(slotIndex: number) {
    clearCopyFeedback();
    setActiveMatchIndex(slotIndex);
    setPreviewWordIndex(null);
  }

  function handleSentenceOptionClick(optionIndex: number) {
    const nextPickedWordIndices = pickedWordIndices.map((pickedIndex, index) =>
      index === activeMatchIndex ? optionIndex : pickedIndex,
    );
    setPickedWordIndices(nextPickedWordIndices);
    setPreviewWordIndex(null);
    void copyToClipboard(
      buildFixedSentence(segments, nextPickedWordIndices),
      "copy",
    );
  }

  function handleSentenceCopyClick() {
    void copyToClipboard(
      buildFixedSentence(segments, pickedWordIndices),
      "copy",
    );
  }

  const wrapperClassName = [
    isLongInput ? "long" : "",
    hasSentenceResults ? "done" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClassName || undefined}>
      <header className="top">
        <button className="home" type="button" onClick={handleReset}>
          swordfinder
        </button>
        <button
          className="theme-toggle"
          type="button"
          aria-label={`Switch to ${nextTheme} mode`}
          onClick={handleThemeToggleClick}
        >
          {nextTheme}
        </button>
      </header>
      <label className="sr" htmlFor="in">
        A phrase or a sentence
      </label>
      <textarea
        ref={textareaRef}
        id="in"
        className="input-box"
        rows={1}
        maxLength={MAX_TEXT_LENGTH}
        placeholder="Type a phrase or a sentence"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="search"
        value={inputText}
        onChange={handleTextareaChange}
        onKeyDown={handleTextareaKeyDown}
      />
      <p className="hint">{hintText}</p>

      <main
        ref={resultsRef}
        className={isLoading ? "results wait" : "results"}
        data-input={isKeyboardNav ? "keyboard" : undefined}
      >
        {phraseMatch ? (
          <PhraseResults
            words={phraseMatch.words}
            expandedWordIndex={expandedWordIndex}
            copyFeedback={copyFeedback}
            onCopyWord={handlePhraseWordClick}
          />
        ) : null}

        {hasSentenceResults ? (
          <SentenceResults
            segments={segments}
            matches={matches}
            pickedWordIndices={pickedWordIndices}
            activeMatchIndex={activeMatchIndex}
            previewWordIndex={previewWordIndex}
            isTouchDevice={isTouchDevice}
            isKeyboardNav={isKeyboardNav}
            copyFeedback={copyFeedback}
            onSelectSlot={handleSentenceSlotClick}
            onSelectOption={handleSentenceOptionClick}
            onPreviewOption={setPreviewWordIndex}
            onCopySentence={handleSentenceCopyClick}
          />
        ) : null}
      </main>

      <div className="sr" role="status" aria-live="polite">
        {announcement}
      </div>
    </div>
  );
}
