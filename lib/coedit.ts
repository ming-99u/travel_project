/** 공동 편집(UX 9차) 순수 로직 — Google 계정 지정 초대, 권한 경계, 민감정보 분리.
 * 서버 라우트와 테스트가 함께 쓴다. 예약번호(booking secrets)는 이 모듈을 거치지 않고
 * 소유자 전용 경로에만 남는다. 비용·지출은 편집자에게 공유한다(정산에 필요). */
import type { TripState } from "@/lib/types";

export type TripRole = "owner" | "editor";
export type MemberStatus = "pending" | "active" | "revoked";

export function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase().slice(0, 160) : "";
}

export function isValidInviteEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** 소유자만: 여행 삭제·공유 링크·멤버 관리·여행기 발행·안 전환·예약번호 */
export type TripAction =
  | "view"
  | "edit"
  | "expenses"
  | "delete"
  | "share"
  | "members"
  | "posts"
  | "options"
  | "secrets";

const OWNER_ONLY: ReadonlySet<TripAction> = new Set(["delete", "share", "members", "posts", "options", "secrets"]);

export function canDo(role: TripRole | null, action: TripAction): boolean {
  if (!role) return false;
  if (role === "owner") return true;
  return !OWNER_ONLY.has(action);
}

/** 초대 수락은 초대받은 이메일과 로그인 이메일이 같을 때만 */
export function canAcceptInvite(inviteEmail: string, sessionEmail: string | null | undefined): boolean {
  const a = normalizeEmail(inviteEmail);
  const b = normalizeEmail(sessionEmail ?? "");
  return Boolean(a && b && a === b);
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/** 편집자에게 내보내는 상태: 소유자 개인 메모·비공개 메모를 비운다. 비용/지출은 그대로 공유. */
export function stateForRole(state: TripState, role: TripRole): TripState {
  if (role === "owner") return state;
  const s = clone(state);
  s.trip.privateMemo = "";
  s.trip.budgetNote = "";
  s.affiliates = [];
  for (const day of s.days) for (const item of day.items) item.note = "";
  for (const stay of s.stays) stay.notePrivate = "";
  for (const booking of s.bookings) booking.notePrivate = "";
  return s;
}

/** 편집자 저장 병합: 편집자가 비워 보낸 소유자 전용 필드를 기존 값으로 되살린다.
 * 공개 범위·제휴·발행 상태도 편집자가 바꿀 수 없다. */
export function mergeEditorSave(incoming: TripState, existing: TripState): TripState {
  const s = clone(incoming);
  s.trip.privateMemo = existing.trip.privateMemo;
  s.trip.budgetNote = existing.trip.budgetNote;
  s.trip.visibility = existing.trip.visibility;
  s.trip.handle = existing.trip.handle;
  s.affiliates = clone(existing.affiliates);
  s.publication = clone(existing.publication);
  const itemNotes = new Map<string, string>();
  for (const day of existing.days) for (const item of day.items) itemNotes.set(item.id, item.note);
  for (const day of s.days) for (const item of day.items) if (itemNotes.has(item.id)) item.note = itemNotes.get(item.id) ?? "";
  const stayNotes = new Map(existing.stays.map((st) => [st.id, st.notePrivate]));
  for (const stay of s.stays) if (stayNotes.has(stay.id)) stay.notePrivate = stayNotes.get(stay.id) ?? "";
  const bookingNotes = new Map(existing.bookings.map((b) => [b.id, b.notePrivate]));
  for (const booking of s.bookings) if (bookingNotes.has(booking.id)) booking.notePrivate = bookingNotes.get(booking.id) ?? "";
  return s;
}
