import { NextResponse } from "next/server";
import { DEMO_TRIP_ID, getDemoTrip } from "@/lib/data/trip";
import { getD1 } from "@/lib/db";
import type { TripState } from "@/lib/types";
import { redactSensitive } from "@/lib/sensitive";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/trips/:id
 * - D1 이 연결되어 있고 trips 행이 있으면 D1 에서 데모 시드를 돌려준다.
 * - 아직 D1 에 데이터가 없으면(로컬 데모) 내장 비식별 데모 여행을 돌려준다.
 */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (db) {
    try {
      const row = await db.prepare("SELECT id, slug, title, subtitle, start_date, end_date, timezone, tagline, note, budget_note, status, visibility, current_publication_version FROM trips WHERE id = ?").bind(id).first();
      if (row) {
        return NextResponse.json({ source: "d1", persisted: true, trip: row });
      }
    } catch {
      /* 스키마가 아직 적용되지 않았으면 아래 데모로 내려간다 */
    }
  }
  if (id === DEMO_TRIP_ID) {
    return NextResponse.json({ source: "demo", persisted: false, trip: getDemoTrip() });
  }
  return NextResponse.json({ error: "trip_not_found" }, { status: 404 });
}

/**
 * PUT /api/trips/:id — 플래너 전체 상태 저장
 * - D1 이 연결되어 있으면 trips 기본 행을 upsert 하고 persisted:true 를 돌려준다.
 * - 로컬(바인딩 없음)에서는 persisted:false 를 돌려주고, 앱은 localStorage 에만 저장한다(스텁).
 * - 저장 전에 민감정보 의심 문자열은 `•••` 로 마스킹해 로그·오류 메시지에 원문이 남지 않게 한다.
 */
export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  let body: TripState;
  try {
    body = (await req.json()) as TripState;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !body.trip || body.trip.id !== id) {
    return NextResponse.json({ error: "trip_id_mismatch" }, { status: 400 });
  }
  const t = body.trip;
  const db = await getD1();
  if (!db) {
    return NextResponse.json({
      persisted: false,
      storage: "local",
      message: "D1 바인딩이 없어 브라우저 localStorage 에만 저장했어요. wrangler d1 로 배포하면 여기서 서버 저장돼요.",
      savedAt: new Date().toISOString(),
      title: redactSensitive(t.title).text,
    });
  }
  try {
    await db
      .prepare(
        `INSERT INTO trips (id, owner_id, slug, title, subtitle, start_date, end_date, timezone, tagline, note, budget_note, status, visibility, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(id) DO UPDATE SET
           slug=excluded.slug, title=excluded.title, subtitle=excluded.subtitle,
           start_date=excluded.start_date, end_date=excluded.end_date, timezone=excluded.timezone,
           tagline=excluded.tagline, note=excluded.note, budget_note=excluded.budget_note,
           status=excluded.status, visibility=excluded.visibility, updated_at=datetime('now')`,
      )
      .bind(
        id,
        "demo-owner",
        t.slug,
        t.title,
        t.subtitle,
        t.startDate,
        t.endDate,
        t.timezone || "Asia/Seoul",
        t.tagline,
        t.note,
        t.budgetNote,
        t.status,
        t.visibility,
      )
      .run();
    return NextResponse.json({ persisted: true, storage: "d1", savedAt: new Date().toISOString() });
  } catch (e) {
    return NextResponse.json(
      { persisted: false, storage: "local", error: "d1_write_failed", message: e instanceof Error ? redactSensitive(e.message).text : "unknown" },
      { status: 200 },
    );
  }
}
