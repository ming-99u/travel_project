/**
 * V2 서버 저장소 (Cloudflare D1) — 프로필(게스트 세션) · 여행 · 안(Option) · 블로그 글 · 공유 토큰
 * 라우트 핸들러에서만 import 한다(클라이언트 번들에 들어가지 않음).
 */
import type { D1Database } from "@/lib/db";
import type { MyTripSummary, TripMeta, TripOptionSummary, TripPost, TripState } from "@/lib/types";
import { getDemoTrip } from "@/lib/data/trip";
import { DEFAULT_FX, summarizeBudget } from "@/lib/budget";
import { slugify, uniqueSlug } from "@/lib/posts";
import { addDays, diffDays, tripNights } from "@/lib/format";

export const SESSION_COOKIE = "tp_uid";

export interface Profile {
  id: string;
  handle: string;
  displayName: string;
  email: string | null;
  isAdmin: boolean;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TripRow {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  start_date: string;
  end_date: string;
  currency: string;
  state_json: string;
  share_token: string | null;
  share_enabled: number;
  created_at: string;
  updated_at: string;
}

export interface OptionRow {
  id: string;
  trip_id: string;
  name: string;
  is_active: number;
  state_json: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PostRow {
  id: string;
  trip_id: string;
  slug: string;
  title: string;
  excerpt: string;
  body_md: string;
  cover_url: string | null;
  day_no: number | null;
  tags: string;
  status: "draft" | "published";
  affiliate_disclosure: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export function newId(prefix: string): string {
  const uuid = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  return `${prefix}_${uuid.replace(/-/g, "").slice(0, 16)}`;
}

export function randomToken(bytes = 12): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) crypto.getRandomValues(arr);
  else for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ── 프로필(게스트 세션) ────────────────────────────────────────────────────────

function mapProfile(r: Record<string, unknown>): Profile {
  return {
    id: String(r.id),
    handle: String(r.handle),
    displayName: String(r.display_name ?? ""),
    email: (r.email as string | null) ?? null,
    isAdmin: Number(r.is_admin ?? 0) === 1,
    avatarUrl: (r.avatar_url as string | null) ?? null,
    createdAt: String(r.created_at ?? ""),
    updatedAt: String(r.updated_at ?? ""),
  };
}

export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export function sessionSetCookie(req: Request, uid: string): string {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(uid)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
}

export async function getProfileFromRequest(db: D1Database, req: Request): Promise<Profile | null> {
  const uid = readCookie(req, SESSION_COOKIE);
  if (!uid || !/^u_[a-z0-9]{8,32}$/.test(uid)) return null;
  const row = await db.prepare("SELECT * FROM tp_profiles WHERE id = ?").bind(uid).first();
  return row ? mapProfile(row) : null;
}

export async function ensureProfile(db: D1Database, req: Request): Promise<{ profile: Profile; setCookie: string | null }> {
  const existing = await getProfileFromRequest(db, req);
  if (existing) return { profile: existing, setCookie: null };
  const id = newId("u");
  let handle = `guest-${randomToken(3)}`;
  for (let i = 0; i < 5; i++) {
    const clash = await db.prepare("SELECT 1 AS x FROM tp_profiles WHERE handle = ?").bind(handle).first();
    if (!clash) break;
    handle = `guest-${randomToken(4)}`;
  }
  await db.prepare("INSERT INTO tp_profiles (id, handle, display_name) VALUES (?, ?, ?)").bind(id, handle, "게스트").run();
  const row = await db.prepare("SELECT * FROM tp_profiles WHERE id = ?").bind(id).first();
  return { profile: mapProfile(row as Record<string, unknown>), setCookie: sessionSetCookie(req, id) };
}

export async function updateProfile(db: D1Database, profileId: string, patch: { handle?: string; displayName?: string; email?: string | null }): Promise<{ ok: true; profile: Profile } | { ok: false; error: string }> {
  const cur = await db.prepare("SELECT * FROM tp_profiles WHERE id = ?").bind(profileId).first();
  if (!cur) return { ok: false, error: "profile_not_found" };
  const p = mapProfile(cur);
  let handle = p.handle;
  if (patch.handle !== undefined) {
    const h = patch.handle.trim().toLowerCase();
    if (!/^[a-z0-9-]{3,30}$/.test(h)) return { ok: false, error: "invalid_handle" };
    const clash = await db.prepare("SELECT id FROM tp_profiles WHERE handle = ? AND id <> ?").bind(h, profileId).first();
    if (clash) return { ok: false, error: "handle_taken" };
    handle = h;
  }
  const displayName = patch.displayName !== undefined ? patch.displayName.trim().slice(0, 40) : p.displayName;
  let email = p.email;
  if (patch.email !== undefined) {
    const e = (patch.email ?? "").trim().slice(0, 120);
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { ok: false, error: "invalid_email" };
    email = e || null;
  }
  await db.prepare("UPDATE tp_profiles SET handle = ?, display_name = ?, email = ?, updated_at = datetime('now') WHERE id = ?").bind(handle, displayName, email, profileId).run();
  const row = await db.prepare("SELECT * FROM tp_profiles WHERE id = ?").bind(profileId).first();
  return { ok: true, profile: mapProfile(row as Record<string, unknown>) };
}

// ── TripState 문서 도우미 ────────────────────────────────────────────────────

export function parseState(json: string): TripState | null {
  try {
    const s = JSON.parse(json) as TripState;
    if (!s || typeof s !== "object" || !s.trip) return null;
    return normalizeState(s);
  } catch {
    return null;
  }
}

/** 오래된·임포트된 문서에도 필수 배열이 모두 있게 보정 */
export function normalizeState(s: TripState): TripState {
  const arr = <T,>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v : []);
  s.schema = s.schema ?? 1;
  s.fx = s.fx && typeof s.fx === "object" ? s.fx : {};
  s.days = arr(s.days).map((d, i) => ({
    ...d,
    no: d.no ?? i + 1,
    items: arr(d.items),
    tips: arr(d.tips),
  }));
  s.stays = arr(s.stays).map((st) => ({ ...st, features: arr(st.features) }));
  s.bookings = arr(s.bookings);
  s.checklists = arr(s.checklists).map((g) => ({ ...g, items: arr(g.items) }));
  s.budget = arr(s.budget);
  s.expenses = arr(s.expenses);
  s.sources = arr(s.sources);
  s.segments = arr(s.segments);
  s.transfers = arr(s.transfers);
  s.flights = arr(s.flights);
  s.parties = arr(s.parties);
  s.affiliates = arr(s.affiliates);
  s.picks = arr(s.picks);
  s.publication = s.publication ?? { version: 0, publishedAt: null };
  s.hero = s.hero ?? null;
  s.hubIntro = s.hubIntro ?? "";
  return s;
}

export function tripMetaFromRow(row: TripRow, state: TripState): TripMeta & { shareEnabled: boolean; shareToken: string | null } {
  return {
    ...state.trip,
    id: row.id,
    slug: row.slug,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date,
    shareEnabled: Boolean(row.share_enabled),
    shareToken: row.share_token,
  };
}

export interface BlankTripInput {
  title: string;
  startDate: string;
  endDate: string;
  destination?: string;
  travelers?: number;
  currency?: string;
}

const BUDGET_DEFAULTS: { name: string; color: string }[] = [
  { name: "항공", color: "#e03131" },
  { name: "숙박", color: "#2563eb" },
  { name: "식비", color: "#d97706" },
  { name: "교통", color: "#0f766e" },
  { name: "입장·투어", color: "#7c3aed" },
  { name: "쇼핑·예비비", color: "#64748b" },
];

const CHECKLIST_DEFAULTS: { title: string; items: string[] }[] = [
  { title: "준비물", items: ["여권·비자 확인", "eSIM·로밍", "충전기·보조배터리", "상비약", "카드·현금"] },
  { title: "예약 확인", items: ["항공권", "숙소", "공항 이동", "투어·입장권"] },
];

export function buildBlankState(input: BlankTripInput): TripState {
  const currency = (input.currency || "KRW").toUpperCase();
  const travelers = Math.max(1, Math.min(50, Math.floor(Number(input.travelers) || 1)));
  const span = Math.max(0, Math.min(90, diffDays(input.startDate, input.endDate)));
  const dest = (input.destination || "").trim();
  const fx: Record<string, number> = {};
  if (currency !== "KRW") fx[currency] = DEFAULT_FX[currency] ?? 1000;
  const days = Array.from({ length: span + 1 }, (_, i) => ({
    id: `d${i + 1}`,
    no: i + 1,
    date: addDays(input.startDate, i),
    title: i === 0 ? "출발 · 도착" : i === span ? "마지막 날 · 귀국" : `${i + 1}일차`,
    summary: "",
    route: "",
    stay: "",
    food: "",
    intro: "",
    items: [],
    tips: [],
  }));
  return {
    schema: 1,
    trip: {
      id: "",
      slug: "",
      handle: "",
      title: input.title.trim().slice(0, 80) || "새 여행",
      subtitle: `${travelers}인 여행`,
      startDate: input.startDate,
      endDate: input.endDate,
      timezone: "Asia/Seoul",
      tagline: "",
      note: "",
      budgetNote: "",
      privateMemo: "",
      country: null,
      city: dest ? { slug: slugify(dest, "place"), name: dest } : null,
      status: "planning",
      visibility: "private",
      travelers,
    },
    fx,
    days,
    stays: [],
    bookings: [],
    checklists: CHECKLIST_DEFAULTS.map((g, gi) => ({
      id: `c${gi + 1}`,
      title: g.title,
      items: g.items.map((text, ii) => ({ id: `c${gi + 1}-${ii + 1}`, text, done: false, isPublic: false })),
    })),
    budget: BUDGET_DEFAULTS.map((b, i) => ({ id: `g${i + 1}`, name: b.name, planKrw: 0, note: "", color: b.color })),
    expenses: [],
    sources: [],
    segments: [],
    transfers: [],
    flights: [],
    parties: [],
    affiliates: [],
    picks: [],
    publication: { version: 0, publishedAt: null },
    hero: null,
    hubIntro: "",
  };
}

export function cloneDemoState(): TripState {
  const d = getDemoTrip();
  // 데모 공개 버전은 0부터 시작하는 개인 사본으로 만든다
  d.publication = { version: 0, publishedAt: null };
  d.trip.visibility = "private";
  return d;
}

// ── 여행 CRUD ────────────────────────────────────────────────────────────────

export async function tripSlugExists(db: D1Database, candidate: string): Promise<boolean> {
  const row = await db.prepare("SELECT 1 AS x FROM tp_trips WHERE slug = ?").bind(candidate).first();
  return Boolean(row);
}

export async function createTripRow(
  db: D1Database,
  profile: Profile,
  state: TripState,
  opts: { title?: string; currency?: string; slugSource?: string } = {},
): Promise<{ id: string; slug: string }> {
  const id = newId("tr");
  const title = (opts.title || state.trip.title || "새 여행").slice(0, 80);
  const base = slugify(opts.slugSource || title, "trip");
  let finalSlug = base;
  for (let n = 2; await tripSlugExists(db, finalSlug); n++) {
    finalSlug = n > 50 ? `${base}-${randomToken(3)}` : `${base}-${n}`;
  }
  state.trip.id = id;
  state.trip.slug = finalSlug;
  state.trip.handle = profile.handle;
  state.trip.title = title;
  const currency = (opts.currency || "KRW").toUpperCase();
  const stateJson = JSON.stringify(state);
  const optId = newId("op");
  await db.batch([
    db
      .prepare(
        `INSERT INTO tp_trips (id, owner_id, slug, title, start_date, end_date, currency, state_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, profile.id, finalSlug, title, state.trip.startDate, state.trip.endDate, currency, stateJson),
    db
      .prepare(`INSERT INTO tp_trip_options (id, trip_id, name, is_active, state_json, sort_order) VALUES (?, ?, ?, 1, ?, 1)`)
      .bind(optId, id, "기본안", stateJson),
  ]);
  return { id, slug: finalSlug };
}

export async function getTripRow(db: D1Database, id: string): Promise<TripRow | null> {
  const row = await db.prepare("SELECT * FROM tp_trips WHERE id = ?").bind(id).first();
  return (row as TripRow | null) ?? null;
}

export async function getOwnedTripRow(db: D1Database, id: string, profileId: string): Promise<TripRow | null> {
  const row = await getTripRow(db, id);
  if (!row || row.owner_id !== profileId) return null;
  return row;
}

export async function listMyTrips(db: D1Database, profileId: string): Promise<MyTripSummary[]> {
  const res = await db.prepare("SELECT id, slug, title, start_date, end_date, state_json, share_enabled, share_token, created_at, updated_at FROM tp_trips WHERE owner_id = ? ORDER BY updated_at DESC").bind(profileId).all();
  const out: MyTripSummary[] = [];
  for (const r of res.results ?? []) {
    const st = parseState(String(r.state_json));
    const b = st ? summarizeBudget(st) : null;
    out.push({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      startDate: String(r.start_date),
      endDate: String(r.end_date),
      days: st?.days.length ?? 0,
      items: st?.days.reduce((a, d) => a + d.items.length, 0) ?? 0,
      nights: tripNights(String(r.start_date), String(r.end_date)),
      planKrw: b?.planKrw ?? 0,
      spentKrw: b?.spentKrw ?? 0,
      shareEnabled: Boolean(r.share_enabled),
      shareToken: (r.share_token as string | null) ?? null,
      role: "owner",
      updatedAt: String(r.updated_at ?? ""),
      createdAt: String(r.created_at ?? ""),
    });
  }
  return out;
}

/** 공동 편집자로 참여 중인 여행 요약 (공유 토큰은 소유자 전용이라 비운다) */
export async function listTripsByIds(db: D1Database, ids: string[]): Promise<MyTripSummary[]> {
  const out: MyTripSummary[] = [];
  for (const id of ids) {
    const row = await getTripRow(db, id);
    if (!row) continue;
    const st = parseState(row.state_json);
    const b = st ? summarizeBudget(st) : null;
    out.push({
      id: row.id,
      slug: row.slug,
      title: row.title,
      startDate: row.start_date,
      endDate: row.end_date,
      days: st?.days.length ?? 0,
      items: st?.days.reduce((a, d) => a + d.items.length, 0) ?? 0,
      nights: tripNights(row.start_date, row.end_date),
      planKrw: b?.planKrw ?? 0,
      spentKrw: b?.spentKrw ?? 0,
      shareEnabled: false,
      shareToken: null,
      role: "editor",
      updatedAt: row.updated_at,
      createdAt: row.created_at,
    });
  }
  return out;
}

/** 활성 안 문서(state)를 저장하고 여행 행 메타도 맞춘다 */
export async function saveTripState(db: D1Database, row: TripRow, state: TripState): Promise<void> {
  state.trip.id = row.id;
  state.trip.slug = row.slug;
  const json = JSON.stringify(state);
  await db.batch([
    db
      .prepare("UPDATE tp_trips SET title = ?, start_date = ?, end_date = ?, state_json = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(state.trip.title.slice(0, 80), state.trip.startDate, state.trip.endDate, json, row.id),
    db.prepare("UPDATE tp_trip_options SET state_json = ?, updated_at = datetime('now') WHERE trip_id = ? AND is_active = 1").bind(json, row.id),
  ]);
}

export async function deleteTripRow(db: D1Database, id: string, profileId: string): Promise<boolean> {
  const row = await getOwnedTripRow(db, id, profileId);
  if (!row) return false;
  await db.prepare("DELETE FROM tp_trips WHERE id = ?").bind(id).run();
  return true;
}

// ── 안(Option) ───────────────────────────────────────────────────────────────

export async function listOptions(db: D1Database, tripId: string): Promise<TripOptionSummary[]> {
  const res = await db.prepare("SELECT * FROM tp_trip_options WHERE trip_id = ? ORDER BY sort_order, created_at").bind(tripId).all();
  const out: TripOptionSummary[] = [];
  for (const raw of res.results ?? []) {
    const r = raw as unknown as OptionRow;
    const st = parseState(r.state_json);
    const b = st ? summarizeBudget(st) : null;
    out.push({
      id: r.id,
      name: r.name,
      isActive: Boolean(r.is_active),
      sortOrder: r.sort_order,
      updatedAt: r.updated_at,
      summary: {
        title: st?.trip.title ?? "",
        startDate: st?.trip.startDate ?? "",
        endDate: st?.trip.endDate ?? "",
        days: st?.days.length ?? 0,
        nights: st ? tripNights(st.trip.startDate, st.trip.endDate) : 0,
        items: st?.days.reduce((a, d) => a + d.items.length, 0) ?? 0,
        planKrw: b?.planKrw ?? 0,
        spentKrw: b?.spentKrw ?? 0,
      },
    });
  }
  return out;
}

export async function cloneOption(db: D1Database, row: TripRow): Promise<{ optionId: string; name: string } | null> {
  const opts = await db.prepare("SELECT * FROM tp_trip_options WHERE trip_id = ? ORDER BY sort_order").bind(row.id).all();
  const rows = (opts.results ?? []) as unknown as OptionRow[];
  const active = rows.find((o) => o.is_active) ?? rows[0];
  if (!active) return null;
  const nextOrder = rows.reduce((a, o) => Math.max(a, o.sort_order), 0) + 1;
  const name = `${nextOrder}안`;
  const id = newId("op");
  await db
    .prepare("INSERT INTO tp_trip_options (id, trip_id, name, is_active, state_json, sort_order) VALUES (?, ?, ?, 0, ?, ?)")
    .bind(id, row.id, name, active.state_json, nextOrder)
    .run();
  return { optionId: id, name };
}

export async function activateOption(db: D1Database, row: TripRow, optionId: string): Promise<boolean> {
  const opt = await db.prepare("SELECT * FROM tp_trip_options WHERE id = ? AND trip_id = ?").bind(optionId, row.id).first();
  if (!opt) return false;
  const o = opt as unknown as OptionRow;
  const st = parseState(o.state_json);
  if (!st) return false;
  st.trip.id = row.id;
  st.trip.slug = row.slug;
  const json = JSON.stringify(st);
  await db.batch([
    db.prepare("UPDATE tp_trip_options SET is_active = 0, updated_at = datetime('now') WHERE trip_id = ?").bind(row.id),
    db.prepare("UPDATE tp_trip_options SET is_active = 1, updated_at = datetime('now') WHERE id = ?").bind(optionId),
    db.prepare("UPDATE tp_trips SET title = ?, start_date = ?, end_date = ?, state_json = ?, updated_at = datetime('now') WHERE id = ?").bind(st.trip.title, st.trip.startDate, st.trip.endDate, json, row.id),
  ]);
  return true;
}

export async function deleteOption(db: D1Database, row: TripRow, optionId: string): Promise<{ ok: boolean; error?: string }> {
  const res = await db.prepare("SELECT * FROM tp_trip_options WHERE trip_id = ?").bind(row.id).all();
  const rows = (res.results ?? []) as unknown as OptionRow[];
  const target = rows.find((o) => o.id === optionId);
  if (!target) return { ok: false, error: "option_not_found" };
  if (target.is_active) return { ok: false, error: "cannot_delete_active_option" };
  if (rows.length <= 1) return { ok: false, error: "cannot_delete_last_option" };
  await db.prepare("DELETE FROM tp_trip_options WHERE id = ?").bind(optionId).run();
  return { ok: true };
}

// ── 블로그 글(tp_posts) ───────────────────────────────────────────────────────

export function mapPost(r: Record<string, unknown>): TripPost {
  return {
    id: String(r.id),
    tripId: String(r.trip_id),
    slug: String(r.slug),
    title: String(r.title),
    excerpt: String(r.excerpt ?? ""),
    bodyMd: String(r.body_md ?? ""),
    coverUrl: (r.cover_url as string | null) ?? null,
    dayNo: r.day_no === null || r.day_no === undefined ? null : Number(r.day_no),
    tags: String(r.tags ?? ""),
    status: (r.status as "draft" | "published") ?? "draft",
    affiliateDisclosure: Boolean(r.affiliate_disclosure),
    publishedAt: (r.published_at as string | null) ?? null,
    createdAt: String(r.created_at ?? ""),
    updatedAt: String(r.updated_at ?? ""),
  };
}

export async function listPosts(db: D1Database, tripId: string): Promise<TripPost[]> {
  const res = await db.prepare("SELECT * FROM tp_posts WHERE trip_id = ? ORDER BY updated_at DESC").bind(tripId).all();
  return (res.results ?? []).map((r) => mapPost(r as Record<string, unknown>));
}

export async function getPost(db: D1Database, tripId: string, postId: string): Promise<TripPost | null> {
  const row = await db.prepare("SELECT * FROM tp_posts WHERE id = ? AND trip_id = ?").bind(postId, tripId).first();
  return row ? mapPost(row) : null;
}

export async function createPost(
  db: D1Database,
  tripId: string,
  fields: { title: string; slug?: string; excerpt: string; bodyMd: string; coverUrl: string | null; dayNo: number | null; tags: string; status: "draft" | "published"; affiliateDisclosure: boolean },
): Promise<TripPost> {
  const id = newId("po");
  const taken = new Set((await db.prepare("SELECT slug FROM tp_posts WHERE trip_id = ?").bind(tripId).all()).results?.map((r) => String(r.slug)) ?? []);
  const slug = uniqueSlug(fields.slug || fields.title, (c) => taken.has(c));
  const publishedAt = fields.status === "published" ? new Date().toISOString() : null;
  await db
    .prepare(
      `INSERT INTO tp_posts (id, trip_id, slug, title, excerpt, body_md, cover_url, day_no, tags, status, affiliate_disclosure, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, tripId, slug, fields.title, fields.excerpt, fields.bodyMd, fields.coverUrl, fields.dayNo, fields.tags, fields.status, fields.affiliateDisclosure ? 1 : 0, publishedAt)
    .run();
  const post = await getPost(db, tripId, id);
  if (!post) throw new Error("post_insert_failed");
  return post;
}

export async function updatePost(
  db: D1Database,
  tripId: string,
  postId: string,
  patch: Partial<{ title: string; slug: string; excerpt: string; bodyMd: string; coverUrl: string | null; dayNo: number | null; tags: string; status: "draft" | "published"; affiliateDisclosure: boolean }>,
): Promise<{ ok: true; post: TripPost } | { ok: false; error: string }> {
  const cur = await getPost(db, tripId, postId);
  if (!cur) return { ok: false, error: "post_not_found" };
  let slug = cur.slug;
  if (patch.slug !== undefined && patch.slug !== cur.slug) {
    let candidate = slugify(patch.slug, "post");
    const exists = async (c: string) => {
      const r = await db.prepare("SELECT 1 AS x FROM tp_posts WHERE trip_id = ? AND slug = ? AND id <> ?").bind(tripId, c, postId).first();
      return Boolean(r);
    };
    if (await exists(candidate)) candidate = uniqueSlug(`${candidate}-${randomToken(2)}`, () => false);
    slug = candidate;
  }
  const status = patch.status ?? cur.status;
  const publishedAt = status === "published" ? cur.publishedAt ?? new Date().toISOString() : null;
  await db
    .prepare(
      `UPDATE tp_posts SET slug = ?, title = ?, excerpt = ?, body_md = ?, cover_url = ?, day_no = ?, tags = ?, status = ?, affiliate_disclosure = ?, published_at = ?, updated_at = datetime('now') WHERE id = ? AND trip_id = ?`,
    )
    .bind(
      slug,
      patch.title ?? cur.title,
      patch.excerpt ?? cur.excerpt,
      patch.bodyMd ?? cur.bodyMd,
      patch.coverUrl !== undefined ? patch.coverUrl : cur.coverUrl,
      patch.dayNo !== undefined ? patch.dayNo : cur.dayNo,
      patch.tags ?? cur.tags,
      status,
      (patch.affiliateDisclosure !== undefined ? patch.affiliateDisclosure : cur.affiliateDisclosure) ? 1 : 0,
      publishedAt,
      postId,
      tripId,
    )
    .run();
  const post = await getPost(db, tripId, postId);
  return post ? { ok: true, post } : { ok: false, error: "post_update_failed" };
}

export async function deletePost(db: D1Database, tripId: string, postId: string): Promise<boolean> {
  const cur = await getPost(db, tripId, postId);
  if (!cur) return false;
  await db.prepare("DELETE FROM tp_posts WHERE id = ? AND trip_id = ?").bind(postId, tripId).run();
  return true;
}

// ── 공유 토큰 ────────────────────────────────────────────────────────────────

export async function setShare(db: D1Database, row: TripRow, enabled: boolean): Promise<{ enabled: boolean; token: string | null }> {
  if (!enabled) {
    await db.prepare("UPDATE tp_trips SET share_enabled = 0, updated_at = datetime('now') WHERE id = ?").bind(row.id).run();
    return { enabled: false, token: row.share_token };
  }
  const token = row.share_token || randomToken(12);
  await db.prepare("UPDATE tp_trips SET share_enabled = 1, share_token = ?, updated_at = datetime('now') WHERE id = ?").bind(token, row.id).run();
  return { enabled: true, token };
}

export interface PublicTripByToken {
  id: string;
  slug: string;
  title: string;
  state: TripState;
  updatedAt: string;
}

export async function getSharedTrip(db: D1Database, token: string): Promise<PublicTripByToken | null> {
  if (!token || !/^[a-f0-9]{8,64}$/i.test(token)) return null;
  const row = await db.prepare("SELECT * FROM tp_trips WHERE share_token = ? AND share_enabled = 1").bind(token).first();
  if (!row) return null;
  const r = row as unknown as TripRow;
  const state = parseState(r.state_json);
  if (!state) return null;
  return { id: r.id, slug: r.slug, title: r.title, state, updatedAt: r.updated_at };
}

export interface PublicBlogTrip {
  id: string;
  slug: string;
  title: string;
  startDate: string;
  endDate: string;
  shareEnabled: boolean;
  shareToken: string | null;
}

export async function getTripBySlugPublic(db: D1Database, slug: string): Promise<PublicBlogTrip | null> {
  const row = await db.prepare("SELECT id, slug, title, start_date, end_date, share_enabled, share_token FROM tp_trips WHERE slug = ?").bind(slug).first();
  if (!row) return null;
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    shareEnabled: Boolean(row.share_enabled),
    shareToken: (row.share_token as string | null) ?? null,
  };
}

export async function listPublishedPosts(db: D1Database, tripId: string): Promise<TripPost[]> {
  const res = await db.prepare("SELECT * FROM tp_posts WHERE trip_id = ? AND status = 'published' ORDER BY COALESCE(published_at, created_at) DESC").bind(tripId).all();
  return (res.results ?? []).map((r) => mapPost(r as Record<string, unknown>));
}

export async function listRecentPublished(
  db: D1Database,
  limit = 30,
): Promise<{ post: TripPost; tripSlug: string; tripTitle: string; isOperator: boolean }[]> {
  // is_operator 컬럼은 0003 마이그레이션 이후에만 있다. 없으면 일반 공개 글로 취급한다.
  try {
    const res = await db
      .prepare(
        "SELECT p.*, t.slug AS trip_slug, t.title AS trip_title, t.is_operator AS trip_is_operator FROM tp_posts p JOIN tp_trips t ON t.id = p.trip_id WHERE p.status = 'published' ORDER BY COALESCE(p.published_at, p.created_at) DESC LIMIT ?",
      )
      .bind(limit)
      .all();
    return (res.results ?? []).map((r) => ({
      post: mapPost(r as Record<string, unknown>),
      tripSlug: String(r.trip_slug),
      tripTitle: String(r.trip_title),
      isOperator: Number(r.trip_is_operator ?? 0) === 1,
    }));
  } catch {
    const res = await db
      .prepare("SELECT p.*, t.slug AS trip_slug, t.title AS trip_title FROM tp_posts p JOIN tp_trips t ON t.id = p.trip_id WHERE p.status = 'published' ORDER BY COALESCE(p.published_at, p.created_at) DESC LIMIT ?")
      .bind(limit)
      .all();
    return (res.results ?? []).map((r) => ({ post: mapPost(r as Record<string, unknown>), tripSlug: String(r.trip_slug), tripTitle: String(r.trip_title), isOperator: false }));
  }
}

/**
 * 글 공개 시 여행 공개 범위를 맞춘다.
 * - 관리자 발행: visibility='public' + is_operator=1 (모두 열람, 제휴 링크 가능)
 * - 일반 사용자 발행: visibility='public', is_operator=0 (제휴 링크 금지)
 * 0003 마이그레이션 전이면 조용히 건너뛴다.
 */
export async function markTripPublished(db: D1Database, tripId: string, opts: { isAdmin: boolean }): Promise<void> {
  try {
    await db
      .prepare("UPDATE tp_trips SET visibility = 'public', is_operator = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(opts.isAdmin ? 1 : 0, tripId)
      .run();
  } catch {
    /* 마이그레이션 전 */
  }
}
