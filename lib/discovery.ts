/**
 * 숙소·투어 일반 탐색 (홈 탭)
 *
 * 숙소 알아보기 / 투어상품 알아보기 탭은 특정 여행(관리자 멜버른 여행)에
 * 맞춘 화면이 아니라, 누구나 목적지를 넣어 검색을 시작하는 일반 탐색이다.
 * 특정 숙소·투어 상품은 공개된 여행 안에서만 보여준다.
 *
 * 검색 진입 링크는 세시간전 제휴 링크만 쓴다. 도시·카테고리 링크가
 * 아직 없으면 일반 예약 링크로 대체하지 않고 "준비 중"으로 표시한다.
 */

import type { AffiliateCategory, OperatorAffiliateLink } from "./monetization";
import { fillAffiliateTemplate } from "./monetization";

export const MELBOURNE = "멜버른";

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
 * 도시별 고정 검색 링크라 "숙소 전체 검색"에 쓰고, 호텔·리조트 같은
 * 유형별 카테고리에는 호텔 검색으로 속이지 않고 같은 도시 숙소 검색으로 보낸다(아래 discoveryLinks).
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

/** 멜버른 숙소 전체 검색 제휴 링크 (세시간전 아고다) */
export const MELBOURNE_STAY_LINK = "https://3ha.in/r/1186497";

/**
 * 도시별 서울 출발 항공권 경로 검색 링크 (세시간전 카약 · 2026-12-28 발급).
 * 카약 "서울 → 도시" 항공권 경로 페이지라 날짜를 미리 박지 않고 방문자가 날짜를 고른다.
 */
export const POPULAR_CITY_FLIGHT_LINKS: Record<string, string> = {
  "오사카": "https://3ha.in/r/1189606",
  "도쿄": "https://3ha.in/r/1189611",
  "후쿠오카": "https://3ha.in/r/1189614",
  "타이베이": "https://3ha.in/r/1189621",
  "방콕": "https://3ha.in/r/1189627",
  "다낭": "https://3ha.in/r/1189653",
  "발리": "https://3ha.in/r/1189658",
  "파리": "https://3ha.in/r/1189666",
  "런던": "https://3ha.in/r/1189671",
  "뉴욕": "https://3ha.in/r/1189682",
};

/**
 * 도시와 무관한 공통 유심·eSIM 링크 (세시간전 유심사 파트너 페이지).
 * 유심사 화면에서 나라·기간을 고르므로 도시명을 붙이지 않는다.
 */
export const GENERIC_USIM_LINK = "https://3ha.in/r/1178555";

/** 도시 이름 별칭 (키: 소문자·공백 제거 형태) */
const CITY_ALIASES: Record<string, string> = {
  "오사카": "오사카",
  "osaka": "오사카",
  "도쿄": "도쿄",
  "tokyo": "도쿄",
  "동경": "도쿄",
  "토쿄": "도쿄",
  "후쿠오카": "후쿠오카",
  "fukuoka": "후쿠오카",
  "후꾸오카": "후쿠오카",
  "타이베이": "타이베이",
  "타이페이": "타이베이",
  "taipei": "타이베이",
  "대북": "타이베이",
  "방콕": "방콕",
  "bangkok": "방콕",
  "다낭": "다낭",
  "danang": "다낭",
  "발리": "발리",
  "bali": "발리",
  "덴파사르": "발리",
  "denpasar": "발리",
  "파리": "파리",
  "paris": "파리",
  "런던": "런던",
  "london": "런던",
  "뉴욕": "뉴욕",
  "뉴욕시티": "뉴욕",
  "newyork": "뉴욕",
  "newyorkcity": "뉴욕",
  "nyc": "뉴욕",
  "멜버른": MELBOURNE,
  "멜번": MELBOURNE,
  "melbourne": MELBOURNE,
};

/** 앞에 붙는 나라 이름 (예: "일본 오사카" → "오사카") */
const COUNTRY_PREFIXES = [
  "일본",
  "대만",
  "타이완",
  "태국",
  "베트남",
  "인도네시아",
  "프랑스",
  "영국",
  "미국",
  "호주",
  "japan",
  "taiwan",
  "thailand",
  "vietnam",
  "indonesia",
  "france",
  "uk",
  "united kingdom",
  "usa",
  "us",
  "australia",
];

/** 뒤에 붙는 행정구역 접미사 (예: "오사카시" → "오사카", "Osaka City" → "osaka") */
const SUBDIVISION_SUFFIXES = ["특별시", "광역시", "city", "prefecture", "province", "state", "시", "현", "부", "도", "주", "성"];

/**
 * 목적지 입력 정규화 — 영문·별칭·행정구역 접미사·국가 접두사를 인기 도시 한글 이름으로 맞춘다.
 * 예: "Osaka" → "오사카", "오사카시" → "오사카", "Tokyo, Japan" → "도쿄", "New York City" → "뉴욕"
 * 목록에 없는 도시는 앞뒤 공백만 정리해 그대로 돌려준다.
 */
export function normalizeDestination(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  // 쉼표 뒤 지역(예: "Osaka, Japan")은 버린다
  let key = trimmed.split(",")[0].normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
  for (const prefix of COUNTRY_PREFIXES) {
    if (key.startsWith(`${prefix} `)) {
      key = key.slice(prefix.length + 1).trim();
      break;
    }
  }
  const compact = key.replace(/\s+/g, "");
  if (CITY_ALIASES[key]) return CITY_ALIASES[key];
  if (CITY_ALIASES[compact]) return CITY_ALIASES[compact];
  for (const suffix of SUBDIVISION_SUFFIXES) {
    if (key.length > suffix.length && key.endsWith(suffix)) {
      const base = key.slice(0, -suffix.length).trim();
      const hit = CITY_ALIASES[base] ?? CITY_ALIASES[base.replace(/\s+/g, "")];
      if (hit) return hit;
    }
    if (compact.length > suffix.length && compact.endsWith(suffix)) {
      const hit = CITY_ALIASES[compact.slice(0, -suffix.length)];
      if (hit) return hit;
    }
  }
  return trimmed.replace(/\s+/g, " ");
}

/** 도시 숙소 전체 검색 링크 (인기 10개 도시 + 멜버른) */
export function cityStayLink(name: string): string | null {
  if (name === MELBOURNE) return MELBOURNE_STAY_LINK;
  return POPULAR_CITY_STAY_LINKS[name] ?? null;
}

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
  /** 제휴 검색 링크. 링크가 없으면 null → "준비 중" 표시 */
  link: OperatorAffiliateLink | null;
  /** 링크가 도시 전체 숙소 검색으로 대신 연결된 경우 등, 화면에 덧붙일 안내 */
  note?: string;
}

/**
 * 목적지 + 카테고리 항목으로 제휴 검색 링크를 만든다.
 * 우선순위:
 * 1) 환경변수 템플릿에 {city}/{query}가 있으면 어떤 도시든 검색어로 치환
 * 2) 도시 숙소 전체 검색 링크(세시간전 아고다) — 있으면 숙소 전체·호텔/민박/리조트/아파트 카드가 같은 도시 숙소 검색으로 간다
 *    (유형별 전용 링크가 없으므로 "호텔 검색"이라고 속이지 않고, 아고다 화면의 숙소 유형 필터로 안내한다)
 * 3) 도시별 항공권 경로 링크(세시간전 카약, 서울 출발)
 * 4) 공통 유심·eSIM 링크(유심사) — 도시명을 붙이지 않는다
 * 5) 멜버른 전용 기본 링크(투어·티켓·렌터카)
 * 나머지는 준비 중(null). 목록에 없는 도시에 멜버른·다른 도시 링크를 붙이지 않는다.
 */
export function discoveryLinks(
  city: string,
  entries: DiscoveryEntry[],
  templates: DiscoveryTemplate[],
): DiscoveryResult[] {
  const name = normalizeDestination(city);
  const stayLink = cityStayLink(name);
  return entries.map((entry) => {
    if (!name || !entry.category) return { entry, link: null };
    const tpl = templates.find((t) => t.category === entry.category);
    if (!tpl) return { entry, link: null };

    const query = entry.keyword ? `${name} ${entry.keyword}` : name;
    const hasPlaceholder = /\{(city|query)\}/.test(tpl.template);
    let url: string | null = null;
    let label = `${name} ${entry.linkLabel}`;
    let note: string | undefined;

    if (tpl.template && (hasPlaceholder || !entry.keyword)) {
      url = fillAffiliateTemplate(tpl.template, query);
    } else if (entry.category === "hotel" && entry.keyword && stayLink) {
      url = stayLink;
      label = `${name} 숙소 전체 검색 열기 (아고다)`;
      note = `유형별 전용 링크는 아직 없어요. 아고다 숙소 검색 화면에서 '숙소 유형'을 골라 좁혀 보세요.`;
    } else if (entry.category === "hotel" && !entry.keyword && stayLink) {
      url = stayLink;
    } else if (entry.category === "flight" && !entry.keyword && POPULAR_CITY_FLIGHT_LINKS[name]) {
      url = POPULAR_CITY_FLIGHT_LINKS[name];
    } else if (entry.category === "usim" && !entry.keyword) {
      url = GENERIC_USIM_LINK;
      label = entry.linkLabel;
    } else if (!tpl.template && name === MELBOURNE && !entry.keyword) {
      url = fillAffiliateTemplate(tpl.melbourneDefaultUrl, name);
    }
    if (!url) return { entry, link: null };
    return {
      entry,
      link: {
        id: `discovery-${entry.key}`,
        partner: tpl.partner,
        label,
        url,
        isActive: true,
      },
      ...(note ? { note } : {}),
    };
  });
}
