const ROW_NOTE_RESERVE_PX = 76;
const MIN_SCALED_WORD_PX = 16;

// Every word stays whole on one line: if the longest is too wide, scale all display type down together.
export function fitPhraseWordSize(
  resultsElement: HTMLElement | null,
  hasPhraseWords: boolean,
): void {
  const rootStyle = document.documentElement.style;
  rootStyle.removeProperty("--big");

  if (!resultsElement || !hasPhraseWords) {
    return;
  }

  const wordElements = Array.from(
    resultsElement.querySelectorAll<HTMLElement>(".row b"),
  );
  if (wordElements.length === 0) {
    return;
  }

  const availableWidth = resultsElement.clientWidth - ROW_NOTE_RESERVE_PX;
  const widestWord = Math.max(
    ...wordElements.map((element) => element.offsetWidth),
  );
  if (availableWidth > 0 && widestWord > availableWidth) {
    const currentSize = Number.parseFloat(
      getComputedStyle(wordElements[0]).fontSize,
    );
    const scaledSize = Math.max(
      MIN_SCALED_WORD_PX,
      Math.floor((currentSize * availableWidth) / widestWord),
    );
    rootStyle.setProperty("--big", `${scaledSize}px`);
  }
}

export function resizeTextarea(
  textarea: HTMLTextAreaElement | null,
  text: string,
): void {
  if (!textarea) {
    return;
  }
  textarea.style.height = "auto";
  if (text.length > 0) {
    textarea.style.height = `${textarea.scrollHeight}px`;
  }
}
