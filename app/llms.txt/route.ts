import { getDemoTrip } from "@/lib/data/trip";
import { buildHub } from "@/lib/public/build";

export const dynamic = "force-static";

/** AI 에이전트·검색 봇용 요약 (공개 여행기만 안내 · 비공개 플래너 경로는 제외) */
export function GET() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";
  const state = getDemoTrip();
  const hub = buildHub(state);
  const lines = [
    "# 트래블모아 (travel_project)",
    "",
    "> 여행 계획을 동선지도 인포그래픽과 날짜별 여행기 시리즈로 발행하는 개인 여행 플래너.",
    "",
    "## 공개 여행기 데모",
    `- [${hub.heading}](${base}${hub.basePath}): ${hub.title}, ${hub.datesLabel}, ${hub.party}`,
    ...hub.toc.map((t) => `- [${t.label} · ${t.title}](${base}${t.href}): ${t.date}`),
    "",
    "## 여행 블로그 (V2)",
    `- [여행 블로그 모음](${base}/blog): 여행별로 쓴 공개 글을 최근 순으로 모아 둔 목록`,
    "- 공개 글은 /blog/<여행 주소>/<글 주소> 형식이며, 글 끝에 이전·다음 글이 이어진다",
    "- 여행 전체 공유는 /s/<토큰> (검색 비노출 · 예약번호·연락처·개인 메모 자동 제외)",
    "",
    "## 참고",
    "- 지도: OpenStreetMap 타일 + Nominatim 검색 (무료)",
    "- 동선지도 인포그래픽 배경: Natural Earth (public domain)",
    "- 이동 시간·항공 시각은 계획 시점 기준이며 실제와 다를 수 있음",
    "- 비공개 플래너(/app/*)와 개인 예약 정보는 색인·공개하지 않음",
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, s-maxage=3600" },
  });
}
