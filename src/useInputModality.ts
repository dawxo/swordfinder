import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const POINTER_TAKEOVER_DISTANCE_PX = 8;

interface UseInputModalityOptions {
  onEnterKeyboardNav?: () => void;
  onExitKeyboardNav?: (event: PointerEvent) => void;
}

export function useInputModality({
  onEnterKeyboardNav,
  onExitKeyboardNav,
}: UseInputModalityOptions): {
  isKeyboardNav: boolean;
  isKeyboardNavRef: RefObject<boolean>;
  enterKeyboardNav: () => void;
  exitKeyboardNav: () => void;
} {
  const [isKeyboardNav, setIsKeyboardNav] = useState(false);
  const isKeyboardNavRef = useRef(false);
  const lastMousePositionRef = useRef<{ x: number; y: number } | null>(null);
  const keyboardMouseAnchorRef = useRef<{ x: number; y: number } | null>(null);

  const enterKeyboardNav = useCallback(() => {
    keyboardMouseAnchorRef.current = lastMousePositionRef.current;
    onEnterKeyboardNav?.();
    if (!isKeyboardNavRef.current) {
      isKeyboardNavRef.current = true;
      setIsKeyboardNav(true);
    }
  }, [onEnterKeyboardNav]);

  const exitKeyboardNav = useCallback(() => {
    keyboardMouseAnchorRef.current = null;
    if (isKeyboardNavRef.current) {
      isKeyboardNavRef.current = false;
      setIsKeyboardNav(false);
    }
  }, []);

  useEffect(() => {
    function handleWindowPointerMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") {
        return;
      }

      const currentPosition = { x: event.clientX, y: event.clientY };
      lastMousePositionRef.current = currentPosition;

      if (!isKeyboardNavRef.current) {
        return;
      }

      // First pointermove after keyboard nav only seeds the anchor so layout shifts never hijack focus.
      const anchor = keyboardMouseAnchorRef.current;
      if (!anchor) {
        keyboardMouseAnchorRef.current = currentPosition;
        return;
      }

      const movedDistance = Math.hypot(
        currentPosition.x - anchor.x,
        currentPosition.y - anchor.y,
      );
      if (movedDistance < POINTER_TAKEOVER_DISTANCE_PX) {
        return;
      }

      exitKeyboardNav();
      onExitKeyboardNav?.(event);
    }

    window.addEventListener("pointermove", handleWindowPointerMove);
    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
    };
  }, [exitKeyboardNav, onExitKeyboardNav]);

  return {
    isKeyboardNav,
    isKeyboardNavRef,
    enterKeyboardNav,
    exitKeyboardNav,
  };
}
