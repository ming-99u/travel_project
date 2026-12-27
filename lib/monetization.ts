/**
 * 트립모아 수익화 설정 (여행 전용 플랫폼)
 *
 * 1) AdSense — 환경변수로만 켠다. 게시자 ID를 코드에 하드코딩하지 않으며,
 *    NEXT_PUBLIC_ADSENSE_CLIENT_ID 가 없으면 광고 슬롯은 아무것도 렌더하지 않는다.
 * 2) 세시간전 제휴 링크 — 카테고리별 링크 템플릿을 환경변수로 받는다.
 *    템플릿 안의 {city} {query} 는 도시명으로 치환된다. 비어 있으면 링크를 만들지 않는다.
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

export const AFFILIATE_CATEGORIES: { key: AffiliateCategory; label: string; envName: string }[] = [
  // 세시간전 제휴 링크는 상품 링크뿐 아니라 검색·목록·카테고리 페이지 링크도 된다.
  // 그래서 도시 기준 "검색해서 예약하기" 진입 링크로 구성한다 (관리자가 생성한 링크를 템플릿에 넣음).
  { key: "hotel", label: "숙소 검색해서 예약하기", envName: "NEXT_PUBLIC_AFFILIATE_HOTEL_URL" },
  { key: "flight", label: "항공권 검색하기", envName: "NEXT_PUBLIC_AFFILIATE_FLIGHT_URL" },
  { key: "tour", label: "투어·액티비티 검색하기", envName: "NEXT_PUBLIC_AFFILIATE_TOUR_URL" },
  { key: "ticket", label: "입장권·티켓 검색하기", envName: "NEXT_PUBLIC_AFFILIATE_TICKET_URL" },
  { key: "usim", label: "유심·eSIM 보기", envName: "NEXT_PUBLIC_AFFILIATE_USIM_URL" },
  { key: "car", label: "렌터카 검색하기", envName: "NEXT_PUBLIC_AFFILIATE_CAR_URL" },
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
 * 환경변수가 비어 있으면 빈 배열이라 화면에 아무것도 붙지 않는다.
 * 반환값은 기존 AffiliateSlot 입력 형식과 같아 고지·rel 규칙을 그대로 탄다.
 */
export function operatorAffiliateLinks(city: string): OperatorAffiliateLink[] {
  const name = city.trim();
  if (!name) return [];
  const out: OperatorAffiliateLink[] = [];
  for (const cat of AFFILIATE_CATEGORIES) {
    const url = fillAffiliateTemplate(env(cat.envName), name);
    if (!url) continue;
    out.push({
      id: `operator-${cat.key}`,
      partner: "partner",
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
