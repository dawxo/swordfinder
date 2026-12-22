import { type KeyboardEvent, useCallback, useRef, useState } from "react";

const ROW_TOLERANCE_PX = 8;

interface PillPosition {
  pillIndex: number;
  centerX: number;
}

interface PillRow {
  top: number;
  pills: PillPosition[];
}

export interface UsePillNavigationOptions {
  pillCount: number;
  onFocusInput: () => void;
}

function groupButtonsIntoRows(
  pillButtons: Array<HTMLButtonElement | null>,
  pillCount: number,
): PillRow[] {
  const rows: PillRow[] = [];

  for (let pillIndex = 0; pillIndex < pillCount; pillIndex += 1) {
    const pillButton = pillButtons[pillIndex];
    if (!pillButton) {
      continue;
    }

    const buttonRect = pillButton.getBoundingClientRect();
    const centerX = buttonRect.left + buttonRect.width / 2;
    const matchingRow = rows.find(
      (row) => Math.abs(row.top - buttonRect.top) <= ROW_TOLERANCE_PX,
    );

    if (matchingRow) {
      matchingRow.pills.push({ pillIndex, centerX });
    } else {
      rows.push({ top: buttonRect.top, pills: [{ pillIndex, centerX }] });
    }
  }

  rows.sort((firstRow, secondRow) => firstRow.top - secondRow.top);
  return rows;
}

function findVerticalNeighborIndex(
  pillButtons: Array<HTMLButtonElement | null>,
  pillCount: number,
  currentPillIndex: number,
  direction: "up" | "down",
): number | null {
  const currentButton = pillButtons[currentPillIndex];
  if (!currentButton) {
    return null;
  }

  const currentRect = currentButton.getBoundingClientRect();
  const currentCenterX = currentRect.left + currentRect.width / 2;
  const rows = groupButtonsIntoRows(pillButtons, pillCount);

  const currentRowIndex = rows.findIndex(
    (row) => Math.abs(row.top - currentRect.top) <= ROW_TOLERANCE_PX,
  );
  if (currentRowIndex === -1) {
    return null;
  }

  const targetRowIndex =
    direction === "down" ? currentRowIndex + 1 : currentRowIndex - 1;
  if (targetRowIndex < 0 || targetRowIndex >= rows.length) {
    return null;
  }

  const targetRowPills = rows[targetRowIndex].pills;
  let closestPillIndex = targetRowPills[0].pillIndex;
  let smallestDistance = Math.abs(targetRowPills[0].centerX - currentCenterX);

  for (const candidatePill of targetRowPills.slice(1)) {
    const horizontalDistance = Math.abs(candidatePill.centerX - currentCenterX);
    if (horizontalDistance < smallestDistance) {
      smallestDistance = horizontalDistance;
      closestPillIndex = candidatePill.pillIndex;
    }
  }

  return closestPillIndex;
}

export function usePillNavigation({
  pillCount,
  onFocusInput,
}: UsePillNavigationOptions) {
  const [rawActivePillIndex, setRawActivePillIndex] = useState(0);
  const pillButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Clamp so roving tabIndex stays on a mounted pill even if pillCount shrinks.
  const activePillIndex =
    pillCount > 0 ? Math.min(rawActivePillIndex, pillCount - 1) : 0;

  const focusPillAtIndex = useCallback(
    (pillIndex: number): boolean => {
      if (pillIndex < 0 || pillIndex >= pillCount) {
        return false;
      }
      const targetButton = pillButtonRefs.current[pillIndex];
      if (!targetButton) {
        return false;
      }
      targetButton.focus();
      targetButton.scrollIntoView({ block: "nearest" });
      return true;
    },
    [pillCount],
  );

  const focusActivePill = useCallback((): boolean => {
    return focusPillAtIndex(activePillIndex) || focusPillAtIndex(0);
  }, [activePillIndex, focusPillAtIndex]);

  function getPillRef(pillIndex: number) {
    return (buttonElement: HTMLButtonElement | null) => {
      pillButtonRefs.current[pillIndex] = buttonElement;
      return () => {
        pillButtonRefs.current[pillIndex] = null;
      };
    };
  }

  function handlePillFocus(pillIndex: number) {
    setRawActivePillIndex(pillIndex);
  }

  function handlePillKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    pillIndex: number,
  ) {
    if (
      event.nativeEvent.isComposing ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    ) {
      return;
    }

    switch (event.key) {
      case "ArrowRight":
        if (focusPillAtIndex(pillIndex + 1)) {
          event.preventDefault();
        }
        return;
      case "ArrowLeft":
        if (focusPillAtIndex(pillIndex - 1)) {
          event.preventDefault();
        }
        return;
      case "ArrowDown": {
        const nextPillIndex = findVerticalNeighborIndex(
          pillButtonRefs.current,
          pillCount,
          pillIndex,
          "down",
        );
        if (nextPillIndex !== null && focusPillAtIndex(nextPillIndex)) {
          event.preventDefault();
        }
        return;
      }
      case "ArrowUp": {
        const previousPillIndex = findVerticalNeighborIndex(
          pillButtonRefs.current,
          pillCount,
          pillIndex,
          "up",
        );
        if (previousPillIndex !== null) {
          if (focusPillAtIndex(previousPillIndex)) {
            event.preventDefault();
          }
        } else {
          event.preventDefault();
          onFocusInput();
        }
        return;
      }
    }
  }

  return {
    activePillIndex,
    focusActivePill,
    getPillRef,
    handlePillFocus,
    handlePillKeyDown,
  };
}
