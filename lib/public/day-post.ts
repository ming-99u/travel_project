/**
 * 일자별 상세 = 블로그 글 한 편 단위 (구글 블로그 연동 대비, 테스트용)
 *
 * 나중에 Blogger API 로 동기화할 때 그대로 쓸 수 있도록, 하루 상세를
 * 안정적인 slug · 제목 · 라벨 · HTML 본문 · 원본(canonical) 링크를 가진
 * 자기완결형 포스트 객체로 만든다. 지금은 동기화를 구현하지 않고
 * 데이터 모양만 고정해 둔다.
 */
import type { PublicDay } from "@/lib/public/build";
import type { DayNarrative } from "@/lib/data/day-narratives";
import { AFFILIATE_BADGE_BODY, AFFILIATE_BADGE_TITLE } from "@/lib/affiliate";

export interface DayPostAffiliateLink {
  label: string;
  url: string;
}

export interface DayPost {
  /** 동기화 키로 쓰는 안정적인 slug (예: melbourne-2027-7n8d-day-2) */
  slug: string;
  title: string;
  /** Blogger 라벨/태그 후보 */
  labels: string[];
  /** 트래블모아 원본 주소 (canonical · 되돌아가는 링크) */
  canonicalUrl: string;
  excerpt: string;
  /** Blogger 본문에 그대로 넣을 수 있는 시맨틱 HTML */
  htmlBody: string;
}

function esc(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildDayPost(
  day: PublicDay,
  narrative: DayNarrative | null,
  affiliateLinks: DayPostAffiliateLink[],
  siteUrl: string,
): DayPost {
  const site = siteUrl.replace(/\/$/, "");
  const canonicalUrl = `${site}${day.basePath}/day/${day.seriesNo}`;
  const title = `${day.seriesNo}일차 · ${day.title}`;
  const labels = [day.city.name, day.seriesTitle, `${day.seriesNo}일차`].filter(Boolean);
  const excerpt = (day.summary || narrative?.paragraphs[0] || day.intro || "").slice(0, 155);

  const parts: string[] = [];
  if (affiliateLinks.length > 0) {
    parts.push(
      `<p><small>제휴 · ${esc(AFFILIATE_BADGE_TITLE)} ${esc(AFFILIATE_BADGE_BODY)}</small></p>`,
    );
  }
  for (const p of narrative?.paragraphs ?? (day.intro ? [day.intro] : [])) {
    parts.push(`<p>${esc(p)}</p>`);
  }
  if (narrative?.flow) parts.push(`<p>${esc(narrative.flow)}</p>`);

  parts.push(`<h2>오늘의 일정</h2>`);
  parts.push(
    `<ul>${day.items
      .map(
        (it) =>
          `<li>${it.time ? `<strong>${esc(it.time)}</strong> ` : ""}${esc(it.text)}${
            it.publicNote ? ` — ${esc(it.publicNote)}` : ""
          }</li>`,
      )
      .join("")}</ul>`,
  );

  if (affiliateLinks.length > 0) {
    parts.push(`<h2>이 일정 예약하기</h2>`);
    parts.push(
      `<ul>${affiliateLinks
        .map(
          (l) =>
            `<li><a href="${esc(l.url)}" rel="sponsored nofollow noopener noreferrer" target="_blank">${esc(l.label)}</a></li>`,
        )
        .join("")}</ul>`,
    );
  }

  if (day.tips.length > 0) {
    parts.push(`<h2>이 날의 팁</h2>`);
    for (const t of day.tips) {
      parts.push(`<h3>${esc(t.title)}</h3><p>${esc(t.text)}</p>`);
    }
  }

  if (narrative?.closing) parts.push(`<p>${esc(narrative.closing)}</p>`);
  parts.push(
    `<p>원본 계획은 <a href="${esc(canonicalUrl)}">트래블모아 ${esc(day.seriesTitle)} ${day.seriesNo}일차</a>에서 볼 수 있어요.</p>`,
  );

  return {
    slug: `${day.seriesSlug}-day-${day.seriesNo}`,
    title,
    labels,
    canonicalUrl,
    excerpt,
    htmlBody: parts.join("\n"),
  };
}
