/**
 * 숙소·투어 일반 탐색 (홈 탭)
 *
 * 숙소 알아보기 / 투어상품 알아보기 탭은 특정 여행(관리자 멜버른 여행)에
 * 맞춘 화면이 아니라, 누구나 목적지를 넣어 검색을 시작하는 일반 탐색이다.
 * 특정 숙소·투어 상품은 공개된 여행 안에서만 보여준다.
 *
 * 검색 진입 링크는 세시간전 제휴 링크만 쓴다. 도시·카테고리 템플릿이
 * 아직 없으면 일반 예약 링크로 대체하지 않고 "준비 중"으로 표시한다.
 */

import type { AffiliateCategory, OperatorAffiliateLink } from "./monetization";
import { fillAffiliateTemplate } from "./monetization";

export const POPULAR_DESTINATIONS = [
  "오사카",
  "도쿄",
  "후쿠오카",
  "타이베이",
  "방콕",
  "다낭",
  "발리",
  "파리",
  "런던",
  "뉴욕",
] as const;

/**
 * 인기 도시 숙소 전체 검색 제휴 링크 (세시간전 아고다).
 * 도시별 고정 검색 링크라 "숙소 전체 검색"에만 쓰고, 호텔·리조트 같은
 * 키워드 카테고리에는 붙이지 않는다 (다른 검색으로 오인 방지).
 */
export const POPULAR_CITY_STAY_LINKS: Record<string, string> = {
  "오사카": "https://3ha.in/r/1187836",
  "도쿄": "https://3ha.in/r/1187844",
  "후쿠오카": "https://3ha.in/r/1187848",
  "타이베이": "https://3ha.in/r/1187856",
  "방콕": "https://3ha.in/r/1187857",
  "다낭": "https://3ha.in/r/1187861",
  "발리": "https://3ha.in/r/1187863",
  "파리": "https://3ha.in/r/1187864",
  "런던": "https://3ha.in/r/1187866",
  "뉴욕": "https://3ha.in/r/1187870",
};

export interface DiscoveryEntry {
  key: string;
  /** 화면에 보이는 카테고리 이름 */
  title: string;
  note: string;
  /** 제휴 카테고리. null이면 아직 제휴 템플릿이 없는 카테고리(준비 중) */
  category: AffiliateCategory | null;
  /** 검색어에 붙는 키워드 (예: "오사카 호텔"). 비우면 도시명만 */
  keyword?: string;
  /** 링크 라벨 접미사 */
  linkLabel: string;
}

export const STAY_ENTRIES: DiscoveryEntry[] = [
  { key: "stay-all", title: "숙소 전체 검색", note: "도시 전체 숙소를 한 번에 비교해요.", category: "hotel", linkLabel: "숙소 검색해서 예약하기 (아고다)" },
  { key: "stay-hotel", title: "호텔", note: "위치·조식·취소 조건을 골라 비교해요.", category: "hotel", keyword: "호텔", linkLabel: "호텔 검색하기 (아고다)" },
  { key: "stay-guesthouse", title: "민박·게스트하우스", note: "가볍게 머물 숙소부터 찾아봐요.", category: "hotel", keyword: "게스트하우스", linkLabel: "민박·게스트하우스 검색하기 (아고다)" },
  { key: "stay-resort", title: "리조트", note: "휴양형 숙소는 리조트부터 봐요.", category: "hotel", keyword: "리조트", linkLabel: "리조트 검색하기 (아고다)" },
  { key: "stay-apartment", title: "아파트·레지던스", note: "장기 숙박·가족 여행에 맞는 숙소예요.", category: "hotel", keyword: "아파트", linkLabel: "아파트·레지던스 검색하기 (아고다)" },
];

export const TOUR_ENTRIES: DiscoveryEntry[] = [
  { key: "tour", title: "투어·액티비티", note: "현지 투어와 액티비티를 날짜별로 비교해요.", category: "tour", linkLabel: "투어·액티비티 예약하기 (마이리얼트립)" },
  { key: "ticket", title: "입장권·티켓", note: "테마파크·전망대·공연 티켓을 미리 사둬요.", category: "ticket", linkLabel: "입장권·티켓 예약하기 (클룩)" },
  { key: "transport-pass", title: "교통패스", note: "지하철·버스 패스는 도시마다 종류가 달라요.", category: null, linkLabel: "교통패스 검색하기" },
  { key: "usim", title: "유심·eSIM", note: "도착하자마자 데이터 쓸 수 있게 준비해요.", category: "usim", linkLabel: "유심·eSIM 보기 (유심사)" },
  { key: "car", title: "렌터카", note: "교외 이동이 많으면 렌터카를 비교해요.", category: "car", linkLabel: "렌터카 검색해서 예약하기 (카약)" },
  { key: "flight", title: "항공권", note: "출발지와 날짜를 골라 항공권을 검색해요.", category: "flight", linkLabel: "항공권 검색하기 (카약)" },
];

/**
 * 카테고리별 제휴 검색 템플릿.
 * - template: 환경변수 템플릿 ({city}/{query} 치환 가능)
 * - melbourneDefaultUrl: 멜버른 전용 기본 링크 (다른 도시에는 쓰지 않음)
 */
export interface DiscoveryTemplate {
  category: AffiliateCategory;
  partner: string;
  template: string;
  melbourneDefaultUrl: string;
}

export interface DiscoveryResult {
  entry: DiscoveryEntry;
  /** 제휴 검색 링크. 템플릿이 없으면 null → "준비 중" 표시 */
  link: OperatorAffiliateLink | null;
}

/**
 * 목적지 + 카테고리 항목으로 제휴 검색 링크를 만든다.
 * - 환경변수 템플릿에 {city}/{query}가 있으면 어떤 도시든 검색어로 치환한다.
 * - 키워드 항목(호텔/리조트 등)은 치환 가능한 템플릿일 때만 링크를 만든다
 *   (고정 링크에 키워드 라벨만 붙이면 다른 검색으로 오인되기 때문).
 * - 템플릿이 없으면 멜버른일 때만 기본 검색 링크를 쓰고, 그 외 도시는 준비 중.
 */
export function discoveryLinks(
  city: string,
  entries: DiscoveryEntry[],
  templates: DiscoveryTemplate[],
): DiscoveryResult[] {
  const name = city.trim();
  return entries.map((entry) => {
    if (!name || !entry.category) return { entry, link: null };
    const tpl = templates.find((t) => t.category === entry.category);
    if (!tpl) return { entry, link: null };

    const query = entry.keyword ? `${name} ${entry.keyword}` : name;
    const hasPlaceholder = /\{(city|query)\}/.test(tpl.template);
    let url: string | null = null;
    if (tpl.template && (hasPlaceholder || !entry.keyword)) {
      url = fillAffiliateTemplate(tpl.template, query);
    } else if (!tpl.template && entry.category === "hotel" && !entry.keyword && POPULAR_CITY_STAY_LINKS[name]) {
      url = POPULAR_CITY_STAY_LINKS[name];
    } else if (!tpl.template && name === "멜버른" && !entry.keyword) {
      url = fillAffiliateTemplate(tpl.melbourneDefaultUrl, name);
    }
    if (!url) return { entry, link: null };
    return {
      entry,
      link: {
        id: `discovery-${entry.key}`,
        partner: tpl.partner,
        label: `${name} ${entry.linkLabel}`,
        url,
        isActive: true,
      },
    };
  });
}
