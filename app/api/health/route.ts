import { NextResponse } from "next/server";
import { getD1 } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getD1();
  return NextResponse.json({
    ok: true,
    service: "travel-project",
    d1: Boolean(db),
    demo: true,
    time: new Date().toISOString(),
  });
}
