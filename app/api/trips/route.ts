import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {buildBlankState, cloneDemoState, createTripRow, listMyTrips, listTripsByIds, normalizeState} from "@/lib/server/store";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";
import type { TripState } from "@/lib/types";
import { listEditorTripIds, listPendingInvites } from "@/lib/server/members";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** GET /api/trips — 로그인한 내 여행 목록 (비로그인 401) */
export async function GET(req: Request) {
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const owned = await listMyTrips(db, profile.id);
  const editorIds = (await listEditorTripIds(db, profile)).filter((id) => !owned.some((t) => t.id === id));
  const trips = [...owned, ...(await listTripsByIds(db, editorIds))].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const invites = await listPendingInvites(db, profile);
  return jsonOk({ invites, profile: { id: profile.id, handle: profile.handle, displayName: profile.displayName, email: profile.email, isAdmin: profile.isAdmin, avatarUrl: profile.avatarUrl }, trips });
}

interface CreateBody {
  template?: "blank" | "demo" | "import";
  title?: string;
  startDate?: string;
  endDate?: string;
  destination?: string;
  travelers?: number;
  currency?: string;
  state?: TripState;
}

/** POST /api/trips — 새 여행 만들기 (빈 여행 / 샘플 복제 / 불러온 state 가져오기) */
export async function POST(req: Request) {
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const body = await readJson<CreateBody>(req);
  if (!body) return jsonFail("invalid_json", 400);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const template = body.template ?? "blank";

  let state: TripState;
  if (template === "demo") {
    state = cloneDemoState();
  } else if (template === "import") {
    if (!body.state || typeof body.state !== "object" || !body.state.trip) return jsonFail("state_required", 400);
    state = normalizeState(body.state);
    if (!state.trip.startDate || !state.trip.endDate) return jsonFail("dates_required", 400);
    if (!body.state.trip.title) state.trip.title = "불러온 여행";
  } else {
    const title = (body.title ?? "").trim();
    const startDate = (body.startDate ?? "").trim();
    const endDate = (body.endDate ?? startDate).trim();
    if (!title) return jsonFail("title_required", 400);
    if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) return jsonFail("invalid_dates", 400);
    if (endDate < startDate) return jsonFail("end_before_start", 400);
    state = buildBlankState({ title, startDate, endDate, destination: body.destination, travelers: body.travelers, currency: body.currency });
    const fx = typeof body.currency === "string" ? body.currency.toUpperCase() : "KRW";
    if (state.trip.subtitle && body.travelers) state.trip.subtitle = `${Math.max(1, Math.floor(Number(body.travelers) || 1))}인 여행`;
    void fx;
  }

  const title = (body.title ?? "").trim() || state.trip.title;
  const currency = (body.currency ?? "KRW").toUpperCase();
  const { id, slug } = await createTripRow(db, profile, state, { title, currency, slugSource: title });
  return jsonOk({ id, slug, trip: { id, slug, title } }, { status: 201 });
}
