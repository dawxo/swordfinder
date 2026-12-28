export interface CopyFeedbackState {
  targetKey: string;
  ok: boolean;
}

export function formatCopyLabel(
  copyFeedback: CopyFeedbackState | null,
  targetKey: string,
): string {
  if (copyFeedback?.targetKey !== targetKey) {
    return "Copy";
  }
  return copyFeedback.ok ? "Copied" : "Not copied";
}

export function isCopyTargetOk(
  copyFeedback: CopyFeedbackState | null,
  targetKey: string,
): boolean {
  return copyFeedback?.targetKey === targetKey && copyFeedback.ok;
}
