import { getDemoTrip } from "@/lib/data/trip";
import { buildHub } from "@/lib/public/build";
import { getD1 } from "@/lib/db";
import { listRecentPublished } from "@/lib/server/store";

/** 공개 여행기 목록이 바뀌면 반영되도록 요청 시 생성한다 (1시간 캐시) */
export const dynamic = "force-dynamic";

/** AI 에이전트·검색 봇용 요약 (공개 여행기만 안내 · 비공개 플래너 경로는 제외) */
export async function GET() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";
  const state = getDemoTrip();
  const hub = buildHub(state);

  // D1에 공개된 여행기 글 (사용자 공개 글 포함 · 비공개·임시저장 제외)
  const db = await getD1();
  const rows = db ? await listRecentPublished(db, 200).catch(() => []) : [];
  const blogLines = rows.map(
    ({ post, tripSlug, tripTitle, isOperator }) =>
      `- [${post.title}](${base}/blog/${encodeURIComponent(tripSlug)}/${encodeURIComponent(post.slug)}): ${tripTitle}${isOperator ? " (관리자 공개 여행)" : ""}${post.publishedAt ? ` · ${post.publishedAt.slice(0, 10)}` : ""}`,
  );

  const lines = [
    "# 트래블모아 (travel_project)",
    "",
    "> 여행 계획을 동선지도 인포그래픽과 날짜별 여행기 시리즈로 발행하는 개인 여행 플래너.",
    "",
    "## 공개 여행기 시리즈 (샘플 · 멜버른 7박 8일)",
    `- [${hub.heading}](${base}${hub.basePath}): ${hub.title}, ${hub.datesLabel}, ${hub.party}`,
    ...hub.toc.map((t) => `- [${t.label} · ${t.title}](${base}${t.href}): ${t.date}`),
    "",
    "## 공개 여행기 글 목록",
    `- [여행기 모음](${base}/blog): 공개된 여행기를 최근 순으로 모아 둔 목록 (아래는 공개 글 목록)`,
    ...(blogLines.length > 0 ? blogLines : ["- (현재 공개된 개별 여행기 글은 없음)"]),
    "- 공개 글은 /blog/<여행 주소>/<글 주소> 형식이며, 날짜별 시리즈는 /<국가>/<도시>/<여행 주소>/day/<일차> 형식이다",
    "- 여행 전체 공유는 /s/<토큰> (검색 비노출 · 예약번호·연락처·개인 메모 자동 제외)",
    "",
    "## 참고",
    `- 샘플 미리보기: ${base}/sample (로그인 없이 보는 읽기 전용 샘플)`,
    `- 사이트맵: ${base}/sitemap.xml`,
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
