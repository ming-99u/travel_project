/**
 * TripState 문서에 대한 순수 변경 함수 (아이템 · 예약 · 지출 · 체크리스트)
 * REST 엔드포인트(/api/trips/[id]/items|bookings|expenses|checklist)와 테스트가 같이 쓴다.
 */
import type { Booking, BookingStatus, ChecklistGroup, Expense, ItineraryItem, TripState } from "@/lib/types";

function clean(v: unknown, max = 300): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// ── items ─────────────────────────────────────────────────────────────────

export function findDay(state: TripState, dayId: string) {
  return state.days.find((d) => d.id === dayId) ?? state.days.find((d) => String(d.no) === String(dayId));
}

export interface NewItemInput {
  dayId: string;
  time?: unknown;
  text?: unknown;
  note?: unknown;
  publicNote?: unknown;
  lat?: unknown;
  lng?: unknown;
  placeName?: unknown;
  address?: unknown;
}

export function addItem(state: TripState, input: NewItemInput): { item: ItineraryItem; dayId: string } | null {
  const day = findDay(state, clean(input.dayId, 60));
  if (!day) return null;
  const text = clean(input.text, 200).trim();
  if (!text) return null;
  const lat = num(input.lat);
  const lng = num(input.lng);
  const item: ItineraryItem = {
    id: genId("i"),
    time: clean(input.time, 24).trim(),
    text,
    note: clean(input.note, 600),
    publicNote: clean(input.publicNote, 600),
    done: false,
    isPublic: true,
  };
  if (lat !== null && lng !== null) {
    item.lat = lat;
    item.lng = lng;
    item.placeName = clean(input.placeName, 120).trim() || text;
    item.address = clean(input.address, 240).trim();
  }
  day.items.push(item);
  return { item, dayId: day.id };
}

const ITEM_PATCH_KEYS = ["time", "text", "note", "publicNote", "done", "isPublic", "lat", "lng", "placeName", "address"] as const;

export function updateItem(state: TripState, itemId: string, patch: Record<string, unknown>): ItineraryItem | null {
  for (const day of state.days) {
    const it = day.items.find((x) => x.id === itemId);
    if (!it) continue;
    for (const k of ITEM_PATCH_KEYS) {
      if (!(k in patch)) continue;
      if (k === "done" || k === "isPublic") (it as unknown as Record<string, unknown>)[k] = Boolean(patch[k]);
      else if (k === "lat" || k === "lng") (it as unknown as Record<string, unknown>)[k] = num(patch[k]);
      else (it as unknown as Record<string, unknown>)[k] = clean(patch[k], k === "note" || k === "publicNote" ? 600 : 240);
    }
    return it;
  }
  return null;
}

export function deleteItem(state: TripState, itemId: string): boolean {
  for (const day of state.days) {
    const idx = day.items.findIndex((x) => x.id === itemId);
    if (idx >= 0) {
      day.items.splice(idx, 1);
      return true;
    }
  }
  return false;
}

// ── bookings ──────────────────────────────────────────────────────────────

export function addBooking(state: TripState, input: Record<string, unknown>): Booking | null {
  const name = clean(input.name, 120).trim();
  if (!name) return null;
  const statusRaw = Number(input.status);
  const booking: Booking = {
    id: genId("b"),
    name,
    dateLabel: clean(input.dateLabel, 60),
    prio: (["1", "2", "3"].includes(String(input.prio)) ? String(input.prio) : "2") as Booking["prio"],
    status: (statusRaw === 0 || statusRaw === 1 || statusRaw === 2 ? statusRaw : 0) as BookingStatus,
    notePrivate: clean(input.notePrivate, 600),
  };
  state.bookings.push(booking);
  return booking;
}

export function updateBooking(state: TripState, bookingId: string, patch: Record<string, unknown>): Booking | null {
  const b = state.bookings.find((x) => x.id === bookingId);
  if (!b) return null;
  if ("name" in patch) b.name = clean(patch.name, 120) || b.name;
  if ("dateLabel" in patch) b.dateLabel = clean(patch.dateLabel, 60);
  if ("notePrivate" in patch) b.notePrivate = clean(patch.notePrivate, 600);
  if ("prio" in patch) b.prio = (["1", "2", "3"].includes(String(patch.prio)) ? String(patch.prio) : b.prio) as Booking["prio"];
  if ("status" in patch) {
    const s = Number(patch.status);
    if (s === 0 || s === 1 || s === 2) b.status = s as BookingStatus;
  }
  return b;
}

export function deleteBooking(state: TripState, bookingId: string): boolean {
  const idx = state.bookings.findIndex((x) => x.id === bookingId);
  if (idx < 0) return false;
  state.bookings.splice(idx, 1);
  return true;
}

// ── expenses ──────────────────────────────────────────────────────────────

export function addExpense(state: TripState, input: Record<string, unknown>): Expense | null {
  const name = clean(input.name, 120).trim() || "(이름 없음)";
  const amount = num(input.amount);
  if (amount === null || amount < 0) return null;
  const currency = (clean(input.currency, 8) || "KRW").toUpperCase();
  const dayId = clean(input.dayId, 60) || null;
  const exp: Expense = {
    id: genId("e"),
    dayId: dayId && findDay(state, dayId) ? findDay(state, dayId)!.id : null,
    name,
    amount,
    currency,
    categoryId: clean(input.categoryId, 60) || state.budget[0]?.id || "",
    payer: clean(input.payer, 40).trim() || "본인",
    spentOn: clean(input.spentOn, 10),
    paid: input.paid === undefined ? true : Boolean(input.paid),
  };
  state.expenses.push(exp);
  return exp;
}

export function updateExpense(state: TripState, expenseId: string, patch: Record<string, unknown>): Expense | null {
  const e = state.expenses.find((x) => x.id === expenseId);
  if (!e) return null;
  if ("name" in patch) e.name = clean(patch.name, 120) || e.name;
  if ("amount" in patch) {
    const a = num(patch.amount);
    if (a !== null && a >= 0) e.amount = a;
  }
  if ("currency" in patch) e.currency = (clean(patch.currency, 8) || e.currency).toUpperCase();
  if ("categoryId" in patch) e.categoryId = clean(patch.categoryId, 60);
  if ("payer" in patch) e.payer = clean(patch.payer, 40).trim() || e.payer;
  if ("spentOn" in patch) e.spentOn = clean(patch.spentOn, 10);
  if ("dayId" in patch) {
    const d = clean(patch.dayId, 60);
    e.dayId = d ? findDay(state, d)?.id ?? null : null;
  }
  if ("paid" in patch) e.paid = Boolean(patch.paid);
  return e;
}

export function deleteExpense(state: TripState, expenseId: string): boolean {
  const idx = state.expenses.findIndex((x) => x.id === expenseId);
  if (idx < 0) return false;
  state.expenses.splice(idx, 1);
  return true;
}

// ── checklists ────────────────────────────────────────────────────────────

export function addChecklistGroup(state: TripState, title: string): ChecklistGroup | null {
  const t = clean(title, 80).trim();
  if (!t) return null;
  const g: ChecklistGroup = { id: genId("c"), title: t, items: [] };
  state.checklists.push(g);
  return g;
}

export function addChecklistItem(state: TripState, groupId: string, text: string): { groupId: string; item: { id: string; text: string; done: boolean; isPublic: boolean } } | null {
  const g = state.checklists.find((x) => x.id === groupId);
  const t = clean(text, 160).trim();
  if (!g || !t) return null;
  const item = { id: genId("ci"), text: t, done: false, isPublic: false };
  g.items.push(item);
  return { groupId: g.id, item };
}

export function updateChecklist(state: TripState, patch: Record<string, unknown>): boolean {
  const g = state.checklists.find((x) => x.id === clean(patch.groupId, 60));
  if (!g) return false;
  let changed = false;
  if (typeof patch.title === "string" && patch.title.trim()) {
    g.title = patch.title.trim().slice(0, 80);
    changed = true;
  }
  if (patch.itemId) {
    const it = g.items.find((x) => x.id === String(patch.itemId));
    if (!it) return false;
    if ("text" in patch) it.text = clean(patch.text, 160) || it.text;
    if ("done" in patch) it.done = Boolean(patch.done);
    if ("isPublic" in patch) it.isPublic = Boolean(patch.isPublic);
    changed = true;
  }
  return changed;
}

export function deleteChecklist(state: TripState, groupId: string, itemId?: string | null): boolean {
  const gi = state.checklists.findIndex((x) => x.id === groupId);
  if (gi < 0) return false;
  if (itemId) {
    const ii = state.checklists[gi].items.findIndex((x) => x.id === itemId);
    if (ii < 0) return false;
    state.checklists[gi].items.splice(ii, 1);
    return true;
  }
  state.checklists.splice(gi, 1);
  return true;
}
