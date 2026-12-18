import {
  type FocusEvent,
  type MouseEvent,
  type RefObject,
  type SubmitEvent,
  useRef,
} from "react";

export interface SearchFormProps {
  query: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (nextQuery: string) => void;
  onSubmit: () => void;
}

export default function SearchForm({
  query,
  inputRef,
  onQueryChange,
  onSubmit,
}: SearchFormProps) {
  const preserveSelectionOnMouseUpRef = useRef(false);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (document.activeElement === inputRef.current) {
      inputRef.current?.select();
    }
    onSubmit();
  }

  function handleInputMouseDown(event: MouseEvent<HTMLInputElement>) {
    const shouldPreserveSelection =
      document.activeElement !== event.currentTarget;
    preserveSelectionOnMouseUpRef.current = shouldPreserveSelection;
    if (shouldPreserveSelection) {
      window.addEventListener(
        "mouseup",
        () => {
          preserveSelectionOnMouseUpRef.current = false;
        },
        { once: true },
      );
    }
  }

  function handleInputFocus(event: FocusEvent<HTMLInputElement>) {
    event.currentTarget.select();
  }

  function handleInputBlur() {
    preserveSelectionOnMouseUpRef.current = false;
  }

  function handleInputMouseUp(event: MouseEvent<HTMLInputElement>) {
    if (preserveSelectionOnMouseUpRef.current) {
      event.preventDefault();
      preserveSelectionOnMouseUpRef.current = false;
    }
  }

  return (
    <form className="search-form" onSubmit={handleSubmit}>
      <label className="sr-only" htmlFor="word-query">
        word or short phrase
      </label>
      <input
        id="word-query"
        ref={inputRef}
        className="search-input"
        type="text"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onMouseDown={handleInputMouseDown}
        onFocus={handleInputFocus}
        onBlur={handleInputBlur}
        onMouseUp={handleInputMouseUp}
        placeholder="word or short phrase"
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <button className="submit-button" type="submit">
        go
      </button>
    </form>
  );
}
