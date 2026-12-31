/** 공유한 여행 피드 — 검색·종류 필터·기간 정렬 (순수 함수, 카드가 늘어도 같은 규칙) */

export type SharedFeedKind = "public" | "sample" | "create";
export type SharedFeedFilter = "all" | SharedFeedKind;
export type SharedFeedSort = "recommended" | "short" | "long";

export interface SharedFeedItem {
  id: string;
  kind: SharedFeedKind;
  title: string;
  sub: string;
  href: string;
  cta: string;
  tags: string[];
  /** 검색용 도시·키워드 */
  keywords: string[];
  /** 박 수. 시작하기 카드처럼 기간이 없으면 null (정렬 시 항상 뒤) */
  nights: number | null;
  days: number | null;
  routeCities: string[];
  period?: string;
  /** 출발까지 D-day 라벨 (지난 여행이면 null) */
  dday?: string | null;
  stays?: number;
  cover?: { src: string; alt: string };
}

export const SHARED_FEED_FILTERS: { id: SharedFeedFilter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "public", label: "공개 여행" },
  { id: "sample", label: "샘플" },
  { id: "create", label: "시작하기" },
];

export function filterSharedFeed(
  items: SharedFeedItem[],
  opts: { query?: string; filter?: SharedFeedFilter; sort?: SharedFeedSort },
): SharedFeedItem[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  const filter = opts.filter ?? "all";
  const sort = opts.sort ?? "recommended";
  const matched = items.filter((item) => {
    if (filter !== "all" && item.kind !== filter) return false;
    if (!q) return true;
    const haystack = [item.title, item.sub, ...item.tags, ...item.keywords, ...item.routeCities]
      .join(" ")
      .toLowerCase();
    return q.split(/\s+/).every((word) => haystack.includes(word));
  });
  if (sort === "recommended") return matched;
  const dir = sort === "short" ? 1 : -1;
  return matched.slice().sort((a, b) => {
    if (a.nights === null && b.nights === null) return 0;
    if (a.nights === null) return 1;
    if (b.nights === null) return -1;
    return (a.nights - b.nights) * dir;
  });
}
