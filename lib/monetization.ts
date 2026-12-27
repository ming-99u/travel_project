/**
 * 트래블모아 수익화 설정 (여행 전용 플랫폼)
 *
 * 1) AdSense — 환경변수로만 켠다. 게시자 ID를 코드에 하드코딩하지 않으며,
 *    NEXT_PUBLIC_ADSENSE_CLIENT_ID 가 없으면 광고 슬롯은 아무것도 렌더하지 않는다.
 * 2) 세시간전 제휴 링크 — 운영자 본인의 공개 제휴 링크를 기본값으로 코드에 둔다
 *    (비밀값이 아님). 환경변수가 있으면 그쪽이 우선한다.
 *    템플릿 안의 {city} {query} 는 도시명으로 치환된다.
 *    제휴 링크가 붙는 화면에는 공정위 대가성 고지가 항상 함께 표시된다
 *    (components/AffiliateSlot.tsx 의 섹션 고지 + 링크별 캡션, 끌 수 없음).
 */

export interface AdSenseConfig {
  clientId: string;
  /** 슬롯 이름 → data-ad-slot 값 */
  slots: Record<string, string>;
}

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

/** ca-pub-… 형식만 허용한다 (잘못 넣은 값으로 스크립트를 불러오지 않기 위해) */
export function isValidAdSenseClientId(value: string): boolean {
  return /^ca-pub-\d{10,}$/.test(value.trim());
}

export function adSenseConfig(): AdSenseConfig | null {
  const clientId = env("NEXT_PUBLIC_ADSENSE_CLIENT_ID");
  if (!isValidAdSenseClientId(clientId)) return null;
  const slots: Record<string, string> = {};
  const home = env("NEXT_PUBLIC_ADSENSE_SLOT_HOME");
  const hub = env("NEXT_PUBLIC_ADSENSE_SLOT_HUB");
  const blog = env("NEXT_PUBLIC_ADSENSE_SLOT_BLOG");
  if (/^\d+$/.test(home)) slots.home = home;
  if (/^\d+$/.test(hub)) slots.hub = hub;
  if (/^\d+$/.test(blog)) slots.blog = blog;
  return { clientId, slots };
}

// ── 세시간전 제휴 링크 템플릿 ─────────────────────────────────────────────

export type AffiliateCategory = "hotel" | "flight" | "tour" | "ticket" | "usim" | "car";

export const AFFILIATE_CATEGORIES: { key: AffiliateCategory; label: string; partner: string; envName: string; melbourneDefaultUrl: string }[] = [
  // 세시간전 제휴 링크는 상품 링크뿐 아니라 검색·목록·카테고리 페이지 링크도 된다.
  // 그래서 도시 기준 "검색해서 예약하기" 진입 링크로 구성한다 (관리자가 생성한 링크를 템플릿에 넣음).
  // 기본값은 멜버른 여행용 링크이므로 멜버른일 때만 쓰고, 환경변수가 있으면 그쪽이 우선한다.
  { key: "hotel", label: "숙소 검색해서 예약하기 (아고다)", partner: "agoda", envName: "NEXT_PUBLIC_AFFILIATE_HOTEL_URL", melbourneDefaultUrl: "https://3ha.in/r/1186497" },
  { key: "flight", label: "항공권 검색하기 (카약)", partner: "kayak", envName: "NEXT_PUBLIC_AFFILIATE_FLIGHT_URL", melbourneDefaultUrl: "https://3ha.in/r/1186509" },
  { key: "tour", label: "투어·액티비티 예약하기 (마이리얼트립)", partner: "myrealtrip", envName: "NEXT_PUBLIC_AFFILIATE_TOUR_URL", melbourneDefaultUrl: "https://3ha.in/r/1178553" },
  { key: "ticket", label: "입장권·티켓 예약하기 (클룩)", partner: "klook", envName: "NEXT_PUBLIC_AFFILIATE_TICKET_URL", melbourneDefaultUrl: "https://3ha.in/r/1178561" },
  { key: "usim", label: "유심·eSIM 보기 (유심사)", partner: "usimsa", envName: "NEXT_PUBLIC_AFFILIATE_USIM_URL", melbourneDefaultUrl: "https://3ha.in/r/1178555" },
  { key: "car", label: "렌터카 검색해서 예약하기 (카약)", partner: "kayak", envName: "NEXT_PUBLIC_AFFILIATE_CAR_URL", melbourneDefaultUrl: "https://3ha.in/r/1186508" },
];

export interface OperatorAffiliateLink {
  id: string;
  partner: string;
  label: string;
  url: string;
  isActive: boolean;
}

/** 템플릿의 {city} {query} 를 도시명으로 치환한다. http(s) 가 아니면 null. */
export function fillAffiliateTemplate(template: string, city: string): string | null {
  const t = template.trim();
  if (!t) return null;
  const q = encodeURIComponent(city.trim());
  const url = t.replaceAll("{city}", q).replaceAll("{query}", q);
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * 운영자 제휴 링크 (세시간전 등) — 도시 기준으로 카테고리 링크를 만든다.
 * 환경변수가 우선하고, 없으면 멜버른일 때만 기본 링크를 쓴다(다른 도시에 멜버른 링크를 붙이지 않음).
 * 반환값은 기존 AffiliateSlot 입력 형식과 같아 고지·rel 규칙을 그대로 탄다.
 */
/**
 * 일반 탐색(숙소·투어 탭)용 카테고리 템플릿.
 * 환경변수 템플릿과 멜버른 기본 링크를 분리해서 넘긴다 —
 * 멜버른 기본 링크가 다른 도시 검색으로 둔갑하지 않게 하기 위함.
 */
export function affiliateSearchTemplates(): {
  category: AffiliateCategory;
  partner: string;
  template: string;
  melbourneDefaultUrl: string;
}[] {
  return AFFILIATE_CATEGORIES.map((cat) => ({
    category: cat.key,
    partner: cat.partner,
    template: env(cat.envName),
    melbourneDefaultUrl: cat.melbourneDefaultUrl,
  }));
}

export function operatorAffiliateLinks(city: string): OperatorAffiliateLink[] {
  const name = city.trim();
  if (!name) return [];
  const out: OperatorAffiliateLink[] = [];
  for (const cat of AFFILIATE_CATEGORIES) {
    const template = env(cat.envName) || (name === "멜버른" ? cat.melbourneDefaultUrl : "");
    const url = fillAffiliateTemplate(template, name);
    if (!url) continue;
    out.push({
      id: `operator-${cat.key}`,
      partner: cat.partner,
      label: `${name} ${cat.label}`,
      url,
      isActive: true,
    });
  }
  return out;
}

/**
 * 운영자 제휴 링크 부착 규칙 (2026-12-27 사용자 확정)
 * - 플랫폼 관리자(운영자)가 제공하는 공개 여행(샘플·관리자 여행)에는 붙일 수 있다.
 * - 일반 사용자의 여행 블로그 글·페이지에는 절대 붙이지 않는다.
 * 호출부는 여행이 관리자 제공인지 명시해야 하며, 기본값은 붙이지 않는 쪽이다.
 */
export function operatorAffiliateLinksForTrip(
  city: string,
  opts: { isOperatorTrip?: boolean } = {},
): OperatorAffiliateLink[] {
  if (!opts.isOperatorTrip) return [];
  return operatorAffiliateLinks(city);
}

// ── 관리자 공개 여행의 예약 항목별 제휴 링크 ──────────────────────────────────
// 실제 예약한 항목(숙소·투어·티켓·렌터카·항공)마다 세시간전 제휴 링크를 하나씩 붙인다.
// 운영자 본인의 공개 제휴 링크(2026-12-27 세시간전 Studio에서 확인)를 기본값으로 둔다.
// 빌드 환경변수가 전달되지 않아도 표시되며, 환경변수가 있으면 그쪽이 우선한다.
// 코드·샘플 데이터에는 예약번호·실명·결제 정보를 넣지 않는다 — 일반 라벨만 둔다.

export interface AdminAffiliateItem {
  key: string;
  category: AffiliateCategory;
  label: string;
  partner: string;
  envName: string;
  defaultUrl: string;
  linkKind: "product" | "search";
}

export const ADMIN_AFFILIATE_ITEMS: AdminAffiliateItem[] = [
  { key: "melbourne-stay", category: "hotel", label: "멜버른 숙소 검색해서 예약하기 (아고다)", partner: "agoda", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_MELBOURNE_STAY_URL", defaultUrl: "https://3ha.in/r/1186497", linkKind: "search" },
  { key: "voco-melbourne-central", category: "hotel", label: "보코 멜버른 센트럴 예약하기", partner: "partner", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_VOCO_MELBOURNE_URL", defaultUrl: "https://3ha.in/r/1178541", linkKind: "product" },
  { key: "rydges-melbourne", category: "hotel", label: "리지스 멜번 예약하기", partner: "partner", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_RYDGES_MELBOURNE_URL", defaultUrl: "https://3ha.in/r/1178533", linkKind: "product" },
  { key: "melbourne-city-suites", category: "hotel", label: "멜버른 시티 스위트 예약하기", partner: "partner", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_MELBOURNE_CITY_SUITES_URL", defaultUrl: "https://3ha.in/r/1178521", linkKind: "product" },
  { key: "port-campbell-stay", category: "hotel", label: "포트 캠벨 숙소 검색해서 예약하기 (아고다)", partner: "agoda", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_PORT_CAMPBELL_STAY_URL", defaultUrl: "https://3ha.in/r/1186500", linkKind: "search" },
  { key: "sea-foam-villas", category: "hotel", label: "시 폼 빌라 포트 캠벨 예약하기", partner: "partner", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_SEA_FOAM_VILLAS_URL", defaultUrl: "https://3ha.in/r/1178527", linkKind: "product" },
  { key: "phillip-island-tour", category: "tour", label: "필립 아일랜드 투어 예약하기 (마이리얼트립)", partner: "myrealtrip", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_PHILLIP_ISLAND_TOUR_URL", defaultUrl: "https://3ha.in/r/1178553", linkKind: "product" },
  { key: "puffing-billy-ticket", category: "ticket", label: "퍼핑 빌리 기차표 예약하기 (클룩)", partner: "klook", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_PUFFING_BILLY_URL", defaultUrl: "https://3ha.in/r/1178561", linkKind: "product" },
  { key: "australia-usim", category: "usim", label: "호주 유심·eSIM 보기 (유심사)", partner: "usimsa", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_AUSTRALIA_USIM_URL", defaultUrl: "https://3ha.in/r/1178555", linkKind: "product" },
  { key: "rental-car", category: "car", label: "멜버른 렌터카 검색해서 예약하기 (카약)", partner: "kayak", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_RENTAL_CAR_URL", defaultUrl: "https://3ha.in/r/1186508", linkKind: "search" },
  { key: "flight", category: "flight", label: "멜버른 항공권 검색하기 (카약)", partner: "kayak", envName: "NEXT_PUBLIC_AFFILIATE_ITEM_FLIGHT_URL", defaultUrl: "https://3ha.in/r/1186509", linkKind: "search" },
];

/** 관리자 공개 여행에만 붙는 항목별 제휴 링크. 환경변수가 있으면 우선, 없으면 기본 링크. */
export function adminTripAffiliateLinks(opts: { isOperatorTrip?: boolean } = {}): OperatorAffiliateLink[] {
  if (!opts.isOperatorTrip) return [];
  const out: OperatorAffiliateLink[] = [];
  for (const item of ADMIN_AFFILIATE_ITEMS) {
    const url = fillAffiliateTemplate(env(item.envName) || item.defaultUrl, "");
    if (!url) continue;
    out.push({ id: `admin-item-${item.key}`, partner: item.partner, label: item.label, url, isActive: true });
  }
  return out;
}

function adminItemsByKey(keys: string[], opts: { isOperatorTrip?: boolean }): OperatorAffiliateLink[] {
  if (!opts.isOperatorTrip) return [];
  const byKey = new Map(adminTripAffiliateLinks(opts).map((l) => [l.id.replace("admin-item-", ""), l]));
  return keys.flatMap((k) => {
    const link = byKey.get(k);
    return link ? [link] : [];
  });
}

/**
 * 숙소 비교 영역 인라인 링크 — 지역(숙소 area)에 맞는 숙소 검색 + 개별 숙소.
 * 별도 예약 섹션을 만들지 않고 숙소 카드/행 옆에 붙이기 위한 매핑.
 */
export function adminStayAffiliateLinks(
  area: string,
  opts: { isOperatorTrip?: boolean } = {},
): OperatorAffiliateLink[] {
  const a = area.trim();
  if (a.includes("포트 캠벨")) {
    return adminItemsByKey(["port-campbell-stay", "sea-foam-villas"], opts);
  }
  if (a.includes("멜버른")) {
    return adminItemsByKey(
      ["melbourne-stay", "voco-melbourne-central", "rydges-melbourne", "melbourne-city-suites"],
      opts,
    );
  }
  return [];
}

export interface AdminDayContext {
  no?: number;
  title?: string;
  summary?: string;
  routeText?: string;
  highlights?: string;
  stay?: string;
}

/**
 * 일자별 일정 인라인 링크 — 그날 일정 키워드에 맞는 예약 항목만 붙인다.
 * 예: 필립 아일랜드 투어 날, 퍼핑 빌리 날, 렌터카 운전일, 출발·귀국일 항공/유심.
 */
export function adminDayAffiliateLinks(
  day: AdminDayContext,
  opts: { isOperatorTrip?: boolean } = {},
): OperatorAffiliateLink[] {
  if (!opts.isOperatorTrip) return [];
  const text = [day.title, day.summary, day.routeText, day.highlights].filter(Boolean).join(" ");
  const keys: string[] = [];
  if (/필립 아일랜드|펭귄/.test(text)) keys.push("phillip-island-tour");
  if (/퍼핑 빌리/.test(text)) keys.push("puffing-billy-ticket");
  if (/렌터카|해안도로|그레이트오션로드|오션로드|포트 캠벨/.test(text)) keys.push("rental-car");
  if (/공항|항공|출국|귀국|KE4\d\d/.test(text)) keys.push("flight");
  if (day.no === 1 && keys.includes("flight")) keys.push("australia-usim");
  // 포트 캠벨에서 자는 날은 그 지역 숙소 링크도 일정 옆에 함께
  if ((day.stay ?? "").includes("포트 캠벨")) keys.push("port-campbell-stay", "sea-foam-villas");
  return adminItemsByKey([...new Set(keys)], opts);
}

/** 같은 URL·라벨 중복 제거 (항목 링크 → 여행 상태 링크 → 카테고리 검색 링크 순으로 우선) */
export function mergeAffiliateLinks<T extends { label: string; url: string }>(...groups: T[][]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const group of groups) {
    for (const link of group) {
      const key = `${link.url}|${link.label}`;
      if (seen.has(key) || seen.has(link.url)) continue;
      seen.add(key);
      seen.add(link.url);
      out.push(link);
    }
  }
  return out;
}
