import { NextResponse } from "next/server";
import { getDemoTrip } from "@/lib/data/trip";
import { buildInfographicModel, type InfographicOptions } from "@/lib/infographic/model";
import { PRESETS, TEMPLATES, type PresetKey, type TemplateKey } from "@/lib/infographic/templates";

export const dynamic = "force-dynamic";

/**
 * GET /api/infographic/model?template=ivory-editorial&preset=editorial&mergeSameCity=1
 * 인포그래픽 렌더 입력 모델(화이트리스트)을 JSON 으로 내려 준다. 화면과 같은 빌더를 쓴다.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const template = (url.searchParams.get("template") ?? "ivory-editorial") as TemplateKey;
  const preset = (url.searchParams.get("preset") ?? "editorial") as PresetKey;
  if (!TEMPLATES[template] || !PRESETS[preset]) {
    return NextResponse.json({ error: "unknown_template_or_preset", templates: Object.keys(TEMPLATES), presets: Object.keys(PRESETS) }, { status: 400 });
  }
  const bool = (k: string, dflt: boolean) => {
    const v = url.searchParams.get(k);
    return v === null ? dflt : v === "1" || v === "true";
  };
  const options: Partial<InfographicOptions> = {
    template,
    preset,
    mergeSameCity: bool("mergeSameCity", true),
    showFlightCards: bool("showFlightCards", true),
    showPartyBar: bool("showPartyBar", true),
    showPhotos: bool("showPhotos", true),
    includeAmounts: bool("includeAmounts", false),
    watermark: bool("watermark", false),
  };
  const model = buildInfographicModel(getDemoTrip(), options);
  return NextResponse.json({ ok: true, model });
}
