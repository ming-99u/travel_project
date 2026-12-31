/** 플래너 되돌리기 — 연속 입력(타이핑)은 한 묶음으로, 삭제 같은 단발 수정은 각각 되돌린다 */

export const UNDO_COALESCE_MS = 1500;
export const UNDO_MAX = 30;

/** 지금 수정 직전 상태를 스냅샷으로 남길지 판단한다 */
export function shouldSnapshot(lastSnapshotAt: number | null, now: number): boolean {
  if (lastSnapshotAt === null) return true;
  return now - lastSnapshotAt >= UNDO_COALESCE_MS;
}

/** 스냅샷을 쌓고 오래된 것부터 버린다 (원본 배열은 바꾸지 않는다) */
export function pushSnapshot<T>(stack: readonly T[], snapshot: T, max = UNDO_MAX): T[] {
  const next = [...stack, snapshot];
  return next.length > max ? next.slice(next.length - max) : next;
}

/** 텍스트 입력 중에는 브라우저 기본 되돌리기(Ctrl+Z)를 가로채지 않는다 */
export function isTextEditingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = (el.tagName ?? "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}
