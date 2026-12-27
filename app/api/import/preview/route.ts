import { NextResponse } from "next/server";
import { ImportError, parsePlannerInput } from "@/lib/importer";
import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/import/preview — { html?: string; json?: string; text?: string }
 * 브라우저 임포터와 같은 순수 파서(lib/importer)를 서버에서도 쓸 수 있게 둔 미리보기 API.
 * 반환은 정규화된 TripState 와 리포트(건수·경고·민감정보 마스킹 위치)뿐이다.
 */
export async function POST(req: Request) {
  const db = await getD1();
  if (db) {
    const auth = await requireProfile(db, req);
    if (!auth.profile) return auth.response;
  }
  let body: { text?: string; html?: string; json?: string };
  try {
    body = (await req.json()) as { text?: string; html?: string; json?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const input = body.text ?? body.html ?? body.json ?? "";
  try {
    const { state, report } = parsePlannerInput(input);
    return NextResponse.json({ ok: true, state, report });
  } catch (e) {
    if (e instanceof ImportError) return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
    return NextResponse.json({ ok: false, error: "import_failed" }, { status: 400 });
  }
}
