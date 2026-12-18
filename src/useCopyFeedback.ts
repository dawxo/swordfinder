import { useEffect, useRef, useState } from "react";

const COPY_TOAST_MS = 950;
const COPY_ERROR_MS = 1600;
const TOAST_EDGE_CLEARANCE_PX = 56;

type ToastAlign = "start" | "center" | "end";
type CopyStatus = "copied" | "error";

interface CopyFeedbackState {
  word: string;
  status: CopyStatus;
  align: ToastAlign;
  copyId: number;
}

export function getToastDuration(status: CopyStatus): number {
  return status === "copied" ? COPY_TOAST_MS : COPY_ERROR_MS;
}

function getToastAlignment(triggerElement: HTMLButtonElement): ToastAlign {
  const buttonRect = triggerElement.getBoundingClientRect();
  const buttonCenterX = buttonRect.left + buttonRect.width / 2;
  if (buttonCenterX < TOAST_EDGE_CLEARANCE_PX) {
    return "start";
  }
  if (window.innerWidth - buttonCenterX < TOAST_EDGE_CLEARANCE_PX) {
    return "end";
  }
  return "center";
}

async function copyTextToClipboard(word: string): Promise<boolean> {
  if (!navigator.clipboard?.writeText) {
    return false;
  }

  try {
    await navigator.clipboard.writeText(word);
    return true;
  } catch {
    return false;
  }
}

export function useCopyFeedback() {
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedbackState | null>(
    null,
  );
  const [copyAnnouncement, setCopyAnnouncement] = useState("");
  const latestCopyIdRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      latestCopyIdRef.current += 1;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function copyWord(word: string, triggerElement: HTMLButtonElement) {
    latestCopyIdRef.current += 1;
    const activeCopyId = latestCopyIdRef.current;
    const align = getToastAlignment(triggerElement);
    const didCopy = await copyTextToClipboard(word);

    if (latestCopyIdRef.current !== activeCopyId) {
      return;
    }

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }

    const status: CopyStatus = didCopy ? "copied" : "error";
    const baseAnnouncement = didCopy
      ? `Copied ${word}`
      : `Could not copy ${word}`;
    // Alternate trailing non-breaking space so rapid repeat clicks on the same word re-announce.
    const announcementText =
      activeCopyId % 2 === 0 ? baseAnnouncement : `${baseAnnouncement}\u00A0`;

    setCopyFeedback({
      word,
      status,
      align,
      copyId: activeCopyId,
    });
    setCopyAnnouncement(announcementText);

    copyTimerRef.current = window.setTimeout(() => {
      if (latestCopyIdRef.current !== activeCopyId) {
        return;
      }
      copyTimerRef.current = null;
      setCopyFeedback(null);
      setCopyAnnouncement("");
    }, getToastDuration(status));
  }

  return { copyFeedback, copyAnnouncement, copyWord };
}
