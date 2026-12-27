/**
 * 장소 검색·역지오코딩 어댑터 (무료 멀티 프로바이더 · 한글 최적화 — V3)
 * - 1순위 Photon(photon.komoot.io): 퍼지 검색·오타·영문 지명에 강함 (API 키 없음)
 * - 보강 Nominatim(OSM): 한국어 표시 이름(name:ko)·주소가 풍부 (API 키 없음, 초당 1회 예의는 라우트에서 처리)
 * - 보조 Open-Meteo Geocoding(GeoNames): 한글 도시/동네 이름에 강함 (API 키 없음)
 * - 한글→영문 별칭 사전으로 "십이사도"→"The Twelve Apostles Victoria" 같은 인기 여행지 검색을 보정한다.
 * - 추후 유료 Google Maps 키를 넣으면 GOOGLE_MAPS_API_KEY env 만으로 Google 어댑터로 전환된다.
 */

export interface GeoPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: "osm" | "google";
  /** OSM osm_value / GeoNames feature_code (예: attraction, restaurant, hotel, city) */
  category?: string;
  /** OSM osm_key (amenity, tourism, shop, place …) — 카테고리 배지 분류에 쓴다 */
  osmKey?: string;
}

export interface PlaceCategory {
  key: string;
  label: string;
}

const PLACE_CATEGORIES = {
  stay: { key: "stay", label: "숙소" },
  food: { key: "food", label: "식당" },
  cafe: { key: "cafe", label: "카페" },
  sight: { key: "sight", label: "관광" },
  museum: { key: "museum", label: "박물관" },
  viewpoint: { key: "viewpoint", label: "전망대" },
  theme: { key: "theme", label: "테마파크" },
  worship: { key: "worship", label: "성당·사원" },
  beach: { key: "beach", label: "해변" },
  park: { key: "park", label: "공원" },
  nature: { key: "nature", label: "자연" },
  market: { key: "market", label: "시장" },
  shopping: { key: "shopping", label: "쇼핑" },
  airport: { key: "airport", label: "공항" },
  transport: { key: "transport", label: "교통" },
  city: { key: "city", label: "도시" },
  area: { key: "area", label: "동네" },
  place: { key: "place", label: "장소" },
} as const satisfies Record<string, PlaceCategory>;

const CATEGORY_TOKENS: [PlaceCategory, string[]][] = [
  [PLACE_CATEGORIES.stay, ["hotel", "hostel", "guest_house", "motel", "apartment", "resort", "camp_site", "chalet", "alpine_hut", "caravan_site", "hotel_building"]],
  [PLACE_CATEGORIES.cafe, ["cafe", "bakery", "ice_cream", "coffee"]],
  [PLACE_CATEGORIES.food, ["restaurant", "fast_food", "food_court", "bar", "pub", "biergarten"]],
  [PLACE_CATEGORIES.viewpoint, ["viewpoint", "observation_tower", "observatory"]],
  [PLACE_CATEGORIES.museum, ["museum", "gallery", "arts_centre", "artwork"]],
  [PLACE_CATEGORIES.theme, ["theme_park", "zoo", "aquarium", "water_park"]],
  [PLACE_CATEGORIES.worship, ["place_of_worship", "temple", "cathedral", "church", "shrine", "mosque", "chapel", "monastery"]],
  [PLACE_CATEGORIES.beach, ["beach", "beach_resort", "bch"]],
  [PLACE_CATEGORIES.park, ["park", "garden", "nature_reserve", "national_park", "recreation_ground", "picnic_site", "prk"]],
  [PLACE_CATEGORIES.nature, ["peak", "mountain_range", "waterfall", "lake", "bay", "glacier", "island", "wood", "volcano", "cave_entrance", "mt", "mtn", "lk", "lks", "isl", "isle"]],
  [PLACE_CATEGORIES.market, ["marketplace", "market"]],
  [PLACE_CATEGORIES.shopping, ["mall", "supermarket", "department_store", "shop", "convenience", "clothes", "gift", "souvenir"]],
  [PLACE_CATEGORIES.airport, ["airport", "aerodrome", "airstrip", "airport_terminal", "airp", "airf"]],
  [PLACE_CATEGORIES.transport, ["station", "railway", "halt", "tram_stop", "bus_stop", "bus_station", "ferry_terminal", "subway_entrance", "taxi", "stn", "rstn"]],
  [PLACE_CATEGORIES.sight, ["attraction", "castle", "palace", "monument", "memorial", "ruins", "archaeological_site", "fort", "city_gate", "tower", "bridge", "lighthouse", "man_made", "building"]],
  [PLACE_CATEGORIES.city, ["city", "town", "pplc", "ppla", "ppla2", "ppla3", "ppla4"]],
  [PLACE_CATEGORIES.area, ["suburb", "quarter", "neighbourhood", "borough", "city_district", "district", "village", "hamlet", "administrative", "boundary", "state", "region", "county", "country", "ppl", "pplx", "pplq", "pplw"]],
];

/**
 * 장소 종류(OSM osm_value / osm_key, GeoNames feature_code)를 한글 배지로 바꾼다.
 * 예: hotel → 숙소, restaurant → 식당, attraction → 관광, station → 교통, city → 도시
 */
export function classifyPlace(input: { category?: string; osmKey?: string } | null | undefined): PlaceCategory {
  const t = (input?.category || "").toLowerCase().trim();
  const k = (input?.osmKey || "").toLowerCase().trim();
  if (!t && !k) return PLACE_CATEGORIES.place;
  if (t) {
    for (const [cat, tokens] of CATEGORY_TOKENS) {
      if (tokens.includes(t)) return cat;
    }
  }
  if (k === "tourism" || k === "historic") return PLACE_CATEGORIES.sight;
  if (k === "shop") return PLACE_CATEGORIES.shopping;
  if (k === "leisure") return PLACE_CATEGORIES.park;
  if (k === "natural") return PLACE_CATEGORIES.nature;
  if (k === "place") return PLACE_CATEGORIES.area;
  return PLACE_CATEGORIES.place;
}

export interface GeoSearchOptions {
  near?: { lat: number; lng: number };
  limit?: number;
}

export interface GeoProvider {
  readonly name: "osm" | "google";
  search(q: string, opts?: GeoSearchOptions): Promise<GeoPlace[]>;
  reverse(lat: number, lng: number): Promise<GeoPlace | null>;
}

export const NOMINATIM_ENDPOINT = "https://nominatim.openstreetmap.org";
export const PHOTON_ENDPOINT = "https://photon.komoot.io/api/";
export const OPEN_METEO_ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";
export const GEO_USER_AGENT = "TravelMoa/3.0 (+https://travel.mmiinngg.com)";
export const UPSTREAM_TIMEOUT_MS = 5500;

const HANGUL_RE = /[\u3131-\u318e\uac00-\ud7a3]/;

export function normalizeQuery(q: string): string {
  return (q || "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function hasHangul(s: string): boolean {
  return HANGUL_RE.test(s || "");
}

/* ─────────────────────────────────────────────────────────────
 * 한글 지명 → 영문 별칭 (인기 여행지·랜드마크 중심)
 * 장소 전체 표현(공백 무시 매칭)을 먼저 바꾸고, 남은 한글 토큰을 단어 사전으로 바꾼다.
 * ───────────────────────────────────────────────────────────── */
export const KOREAN_PLACE_ALIASES: Record<string, string> = {
  // 호주
  "멜버른 스카이덱": "Melbourne Skydeck",
  "멜버른 스카이 데크": "Melbourne Skydeck",
  "그레이트 오션 로드": "Great Ocean Road",
  "그레이트오션로드": "Great Ocean Road",
  "십이 사도": "The Twelve Apostles Victoria",
  "십이사도": "The Twelve Apostles Victoria",
  "퍼핑 빌리": "Puffing Billy Railway",
  "퍼핑빌리": "Puffing Billy Railway",
  "필립 아일랜드": "Phillip Island",
  "필립아일랜드": "Phillip Island",
  "시드니 오페라하우스": "Sydney Opera House",
  "시드니 오페라 하우스": "Sydney Opera House",
  "오페라하우스": "Opera House",
  "브라이튼 비치 박스": "Brighton Bathing Boxes",
  "세인트 킬다": "St Kilda",
  "사우스 멜버른 마켓": "South Melbourne Market",
  "퀸 빅토리아 마켓": "Queen Victoria Market",
  "로얄 식물원": "Royal Botanic Gardens",
  "왕립 식물원": "Royal Botanic Gardens",
  "그레이브스 바": "Graves Bar",
  // 뉴질랜드
  "밀포드 사운드": "Milford Sound",
  "호빗 마을": "Hobbiton",
  "호비튼": "Hobbiton",
  "와나카": "Wanaka",
  "퀸스타운": "Queenstown",
  "테카포 호수": "Lake Tekapo",
  // 유럽
  "에펠탑": "Eiffel Tower",
  "에펠 탑": "Eiffel Tower",
  "루브르 박물관": "Louvre Museum",
  "베르사유 궁": "Palace of Versailles",
  "콜로세움": "Colosseum Rome",
  "로마 콜로세움": "Colosseum Rome",
  "트레비 분수": "Trevi Fountain",
  "판테온": "Pantheon Rome",
  "스페인 계단": "Spanish Steps",
  "피사의 사탑": "Leaning Tower of Pisa",
  "두오모": "Duomo",
  "아말피 해안": "Amalfi Coast",
  "친퀘테레": "Cinque Terre",
  "산토리니": "Santorini",
  "파르테논 신전": "Parthenon",
  "아크로폴리스": "Acropolis of Athens",
  "사그라다 파밀리아": "Sagrada Familia",
  "구엘 공원": "Park Guell",
  "알함브라 궁전": "Alhambra",
  "브란덴부르크 문": "Brandenburg Gate",
  "노이슈반슈타인 성": "Neuschwanstein Castle",
  "마터호른": "Matterhorn",
  "융프라우요흐": "Jungfraujoch",
  "부다 왕궁": "Buda Castle",
  "카를교": "Charles Bridge",
  "타임스퀘어": "Times Square",
  "자유의 여신상": "Statue of Liberty",
  "센트럴파크": "Central Park",
  "브루클린 브릿지": "Brooklyn Bridge",
  "골든게이트 브릿지": "Golden Gate Bridge",
  "그랜드 캐니언": "Grand Canyon",
  "나이아가라 폭포": "Niagara Falls",
  // 아시아
  "도쿄 타워": "Tokyo Tower",
  "도쿄타워": "Tokyo Tower",
  "도쿄 스카이트리": "Tokyo Skytree",
  "스카이트리": "Tokyo Skytree",
  "도쿄 타워 스카이트리": "Tokyo Skytree",
  "후시미 이나리": "Fushimi Inari Taisha",
  "후시미 이나리 신사": "Fushimi Inari Taisha",
  "도톤보리": "Dotonbori",
  "오사카 성": "Osaka Castle",
  "나라 대불": "Todai-ji",
  "센소지": "Sensoji",
  "도쿄 디즈니랜드": "Tokyo Disneyland",
  "유니버설 스튜디오 재팬": "Universal Studios Japan",
  "오키나와 츄라우미": "Okinawa Churaumi Aquarium",
  "타이베이 101": "Taipei 101",
  "그랜드 팰리스": "Grand Palace Bangkok",
  "왓 아룬": "Wat Arun",
  "앙코르 와트": "Angkor Wat",
  "할롱베이": "Ha Long Bay",
  "사이공 노트르담": "Notre-Dame Cathedral of Saigon",
  "마리나 베이 샌즈": "Marina Bay Sands",
  "가든스 바이 더 베이": "Gardens by the Bay",
  // 국내 인기 여행지
  "협재해변": "Hyeopjae Beach",
  "협재 해변": "Hyeopjae Beach",
  "제주 협재해변": "Hyeopjae Beach",
  "함덕해변": "Hamdeok Beach",
  "성산일출봉": "Seongsan Ilchulbong",
  "남산타워": "N Seoul Tower",
  "남산 서울타워": "N Seoul Tower",
  "남산 서울 타워": "N Seoul Tower",
  "경복궁": "Gyeongbokgung",
  "창덕궁": "Changdeokgung",
  "덕수궁": "Deoksugung",
  "한라산": "Hallasan",
  "불국사": "Bulguksa",
  "첨성대": "Cheomseongdae",
  "해운대 해수욕장": "Haeundae Beach",
  "해운대해수욕장": "Haeundae Beach",
  "광안리 해수욕장": "Gwangalli Beach",
  "광안리해수욕장": "Gwangalli Beach",
  "전주 한옥마을": "Jeonju Hanok Village",
  "북촌 한옥마을": "Bukchon Hanok Village",
  "명동": "Myeongdong",
  "홍대": "Hongdae",
  "강남": "Gangnam",
  "이태원": "Itaewon",
};

export const KOREAN_PLACE_WORDS: Record<string, string> = {
  // 도시·국가
  "멜버른": "Melbourne", "시드니": "Sydney", "브리즈번": "Brisbane", "골드코스트": "Gold Coast", "케언즈": "Cairns", "퍼스": "Perth", "애들레이드": "Adelaide", "호바트": "Hobart", "울루루": "Uluru",
  "로마": "Rome", "피렌체": "Florence", "베네치아": "Venice", "밀라노": "Milan", "나폴리": "Naples", "폼페이": "Pompeii", "아말피": "Amalfi", "토스카나": "Tuscany", "돌로미티": "Dolomites", "베로나": "Verona",
  "파리": "Paris", "니스": "Nice", "리옹": "Lyon", "마르세유": "Marseille", "몽생미셸": "Mont Saint-Michel", "스트라스부르": "Strasbourg",
  "런던": "London", "에든버러": "Edinburgh", "옥스퍼드": "Oxford", "케임브리지": "Cambridge", "맨체스터": "Manchester",
  "도쿄": "Tokyo", "오사카": "Osaka", "교토": "Kyoto", "나고야": "Nagoya", "후쿠오카": "Fukuoka", "삿포로": "Sapporo", "오키나와": "Okinawa", "나하": "Naha", "고베": "Kobe", "나라": "Nara", "요코하마": "Yokohama", "하카타": "Hakata", "벳푸": "Beppu", "가나자와": "Kanazawa", "히로시마": "Hiroshima", "하코네": "Hakone", "닛코": "Nikko", "가마쿠라": "Kamakura",
  "뉴욕": "New York", "샌프란시스코": "San Francisco", "로스앤젤레스": "Los Angeles", "라스베이거스": "Las Vegas", "시카고": "Chicago", "워싱턴": "Washington", "보스턴": "Boston", "시애틀": "Seattle", "하와이": "Hawaii", "호놀룰루": "Honolulu", "마이애미": "Miami", "올랜도": "Orlando", "샌디에이고": "San Diego",
  "방콕": "Bangkok", "치앙마이": "Chiang Mai", "푸켓": "Phuket", "파타야": "Pattaya", "다낭": "Da Nang", "하노이": "Hanoi", "호치민": "Ho Chi Minh City", "호이안": "Hoi An", "나트랑": "Nha Trang", "달랏": "Da Lat", "푸꾸옥": "Phu Quoc",
  "싱가포르": "Singapore", "쿠알라룸푸르": "Kuala Lumpur", "발리": "Bali", "세부": "Cebu", "보라카이": "Boracay", "마닐라": "Manila", "이스탄불": "Istanbul", "두바이": "Dubai", "카이로": "Cairo", "마라케시": "Marrakech",
  "타이베이": "Taipei", "가오슝": "Kaohsiung", "홍콩": "Hong Kong", "마카오": "Macau", "베이징": "Beijing", "상하이": "Shanghai", "칭다오": "Qingdao",
  "프라하": "Prague", "비엔나": "Vienna", "빈": "Vienna", "부다페스트": "Budapest", "바르셀로나": "Barcelona", "마드리드": "Madrid", "세비야": "Seville", "그라나다": "Granada", "리스본": "Lisbon", "포르투": "Porto", "암스테르담": "Amsterdam", "브뤼셀": "Brussels", "베를린": "Berlin", "뮌헨": "Munich", "취리히": "Zurich", "인터라켄": "Interlaken", "루체른": "Lucerne", "제네바": "Geneva", "아테네": "Athens", "두브로브니크": "Dubrovnik", "스플리트": "Split",
  "호주": "Australia", "뉴질랜드": "New Zealand", "일본": "Japan", "중국": "China", "대만": "Taiwan", "태국": "Thailand", "베트남": "Vietnam", "필리핀": "Philippines", "인도네시아": "Indonesia", "말레이시아": "Malaysia",
  "이탈리아": "Italy", "프랑스": "France", "영국": "United Kingdom", "독일": "Germany", "스페인": "Spain", "포르투갈": "Portugal", "스위스": "Switzerland", "오스트리아": "Austria", "체코": "Czechia", "헝가리": "Hungary", "그리스": "Greece", "터키": "Turkey", "튀르키예": "Turkey", "미국": "United States", "캐나다": "Canada", "멕시코": "Mexico", "이집트": "Egypt", "모로코": "Morocco", "아이슬란드": "Iceland", "노르웨이": "Norway", "스웨덴": "Sweden", "핀란드": "Finland", "덴마크": "Denmark", "크로아티아": "Croatia",
  "제주": "Jeju", "서귀포": "Seogwipo", "서울": "Seoul", "부산": "Busan", "경주": "Gyeongju", "강릉": "Gangneung", "여수": "Yeosu", "전주": "Jeonju", "속초": "Sokcho", "인천": "Incheon", "대구": "Daegu", "대전": "Daejeon", "광주": "Gwangju", "춘천": "Chuncheon", "포항": "Pohang", "통영": "Tongyeong", "거제": "Geoje", "안동": "Andong",
  // 시설·유형 단어
  "공항": "Airport", "타워": "Tower", "해변": "Beach", "해수욕장": "Beach", "박물관": "Museum", "미술관": "Art Gallery", "공원": "Park", "시장": "Market", "대성당": "Cathedral", "신전": "Temple", "사원": "Temple", "다리": "Bridge", "광장": "Square", "폭포": "Falls", "호수": "Lake", "전망대": "Observatory", "리조트": "Resort", "호텔": "Hotel", "터미널": "Terminal", "기차역": "Station",
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface TranslationResult {
  /** 번역된 검색어(완전 번역에 성공했을 때만 원문과 달라진다) */
  text: string;
  changed: boolean;
}

/**
 * 한글 검색어를 영문 지명으로 보정한다.
 * - 별칭 사전의 장소 표현을 먼저 치환(공백 무시) → 남은 한글 토큰을 단어 사전으로 치환
 * - 한글이 남으면(부분 번역) 업스트림 검색을 망치므로 원문을 그대로 돌려준다
 */
export function translateQuery(q: string): TranslationResult {
  const original = (q || "").normalize("NFC").trim().replace(/\s+/g, " ");
  if (!original || !HANGUL_RE.test(original)) return { text: original, changed: false };

  let work = original;
  let replaced = false;

  // 1) 장소 표현(긴 키부터) — 키 공백을 \s* 로 매칭
  const phrases = Object.entries(KOREAN_PLACE_ALIASES).sort((a, b) => b[0].length - a[0].length);
  for (const [ko, en] of phrases) {
    const compactKo = ko.replace(/\s+/g, "");
    const pattern = compactKo.split("").map(escapeRegExp).join("\\s*");
    const re = new RegExp(pattern, "gi");
    if (re.test(work)) {
      work = work.replace(re, ` ${en} `);
      replaced = true;
    }
  }

  // 2) 남은 한글 토큰 — 단어 사전(조사 꼬리 제거)
  const tokens = work.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const out: string[] = [];
  for (const tk of tokens) {
    if (!HANGUL_RE.test(tk)) {
      out.push(tk);
      continue;
    }
    const bare = tk.replace(/^[()[\]{}.,]+|[()[\]{}.,]+$/g, "");
    const stem = bare.replace(/(에서는|에서|으로는|으로|까지|부터|에는|에|로|을|를|은|는|이|가)$/u, "");
    const hit = KOREAN_PLACE_WORDS[bare] ?? KOREAN_PLACE_WORDS[stem];
    if (hit) {
      out.push(hit);
      replaced = true;
    } else {
      out.push(tk);
    }
  }
  const text = out.join(" ").replace(/\s+/g, " ").trim();
  if (!replaced || HANGUL_RE.test(text)) return { text: original, changed: false };
  return { text, changed: text.toLowerCase() !== original.toLowerCase() };
}

/* ─────────────────────────────────────────────────────────────
 * 업스트림 호출 공통 (타임아웃 가드)
 * ───────────────────────────────────────────────────────────── */
async function timedFetch(fetchImpl: typeof fetch, url: string, init: RequestInit = {}, timeoutMs = UPSTREAM_TIMEOUT_MS): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

/* ─────────────────────────────────────────────────────────────
 * Nominatim (OSM) — 한국어 표시 이름·주소
 * ───────────────────────────────────────────────────────────── */
interface NominatimItem {
  place_id?: number | string;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  type?: string;
  category?: string;
  class?: string;
  addresstype?: string;
  importance?: number;
  namedetails?: Record<string, string>;
}

export interface RawPlace extends GeoPlace {
  provider: "nominatim" | "photon" | "open-meteo" | "google";
  /** OSM osm_value 또는 GeoNames feature_code */
  kind?: string;
  /** OSM osm_key (place, tourism, natural …) */
  osmKey?: string;
  importance?: number;
  altNames?: string[];
}

function fromNominatimItem(item: NominatimItem, query?: string): RawPlace | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const display = item.display_name || "";
  const baseName = (item.name || display.split(",")[0] || "").trim();
  if (!baseName) return null;
  const koName = item.namedetails?.["name:ko"];
  const name = koName && koName.trim() ? koName.trim() : baseName;
  const altNames = [item.name, item.namedetails?.["name:ko"], item.namedetails?.["name:en"], item.namedetails?.["int_name"], item.namedetails?.["name"]].filter((v): v is string => Boolean(v && v.trim()));
  return {
    id: `osm:${item.place_id ?? `${lat.toFixed(5)},${lng.toFixed(5)}`}`,
    name: name.slice(0, 120),
    address: display.slice(0, 240),
    lat,
    lng,
    source: "osm",
    category: item.type,
    provider: "nominatim",
    kind: item.type || item.addresstype,
    osmKey: item.class || item.category,
    importance: Number.isFinite(Number(item.importance)) ? Number(item.importance) : undefined,
    altNames: [...new Set(altNames)],
  };
}

export function createNominatimProvider(fetchImpl: typeof fetch = fetch): GeoProvider {
  const headers = { Accept: "application/json", "Accept-Language": "ko,en;q=0.8", "User-Agent": GEO_USER_AGENT };
  return {
    name: "osm",
    async search(q, opts) {
      const params = new URLSearchParams({
        format: "jsonv2",
        addressdetails: "1",
        namedetails: "1",
        limit: String(Math.min(8, Math.max(1, opts?.limit ?? 6))),
        q,
      });
      if (opts?.near) {
        const { lat, lng } = opts.near;
        const d = 1.5;
        params.set("viewbox", `${lng - d},${lat + d},${lng + d},${lat - d}`);
        params.set("bounded", "0");
      }
      const res = await timedFetch(fetchImpl, `${NOMINATIM_ENDPOINT}/search?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`nominatim_search_${res.status}`);
      const data = (await res.json()) as NominatimItem[];
      if (!Array.isArray(data)) return [];
      return data.map((it) => fromNominatimItem(it, q)).filter((p): p is RawPlace => Boolean(p));
    },
    async reverse(lat, lng) {
      const params = new URLSearchParams({ format: "jsonv2", addressdetails: "1", namedetails: "1", lat: String(lat), lon: String(lng), zoom: "16" });
      const res = await timedFetch(fetchImpl, `${NOMINATIM_ENDPOINT}/reverse?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`nominatim_reverse_${res.status}`);
      const data = (await res.json()) as NominatimItem;
      if (!data || typeof data !== "object") return null;
      return fromNominatimItem(data);
    },
  };
}

/* ─────────────────────────────────────────────────────────────
 * Photon (photon.komoot.io) — 퍼지·영문 지명에 강함
 * ───────────────────────────────────────────────────────────── */
interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number | string;
    osm_type?: string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    postcode?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    type?: string;
  };
}

function fromPhotonFeature(f: PhotonFeature): RawPlace | null {
  const coords = f.geometry?.coordinates;
  const lng = Number(coords?.[0]);
  const lat = Number(coords?.[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const p = f.properties ?? {};
  const streetPart = [p.street, p.housenumber].filter(Boolean).join(" ");
  const name = (p.name || streetPart || p.city || p.district || "").trim();
  if (!name) return null;
  const parts: string[] = [];
  for (const part of [streetPart, p.district, p.city, p.county, p.state, p.country]) {
    const v = (part || "").trim();
    if (v && !parts.some((x) => x.toLowerCase() === v.toLowerCase())) parts.push(v);
  }
  return {
    id: `photon:${p.osm_type ?? ""}${p.osm_id ?? `${lat.toFixed(5)},${lng.toFixed(5)}`}`,
    name: name.slice(0, 120),
    address: parts.join(", ").slice(0, 240),
    lat,
    lng,
    source: "osm",
    category: p.osm_value,
    provider: "photon",
    kind: p.osm_value,
    osmKey: p.osm_key,
    altNames: [p.name, p.city].filter((v): v is string => Boolean(v && v.trim())),
  };
}

export function createPhotonProvider(fetchImpl: typeof fetch = fetch): GeoProvider {
  const headers = { Accept: "application/json", "User-Agent": GEO_USER_AGENT };
  return {
    name: "osm",
    async search(q, opts) {
      const params = new URLSearchParams({ q, limit: String(Math.min(10, Math.max(1, opts?.limit ?? 8))) });
      if (HANGUL_RE.test(q)) params.set("lang", "default");
      else params.set("lang", "en");
      if (opts?.near) {
        params.set("lat", opts.near.lat.toFixed(4));
        params.set("lon", opts.near.lng.toFixed(4));
      }
      const res = await timedFetch(fetchImpl, `${PHOTON_ENDPOINT}?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`photon_search_${res.status}`);
      const data = (await res.json()) as { features?: PhotonFeature[] };
      return (data.features ?? []).map(fromPhotonFeature).filter((p): p is RawPlace => Boolean(p));
    },
    async reverse(lat, lng) {
      const params = new URLSearchParams({ lat: String(lat), lon: String(lng), limit: "1" });
      const res = await timedFetch(fetchImpl, `${PHOTON_ENDPOINT}?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`photon_reverse_${res.status}`);
      const data = (await res.json()) as { features?: PhotonFeature[] };
      const first = data.features?.[0];
      return first ? fromPhotonFeature(first) : null;
    },
  };
}

/* ─────────────────────────────────────────────────────────────
 * Open-Meteo Geocoding (GeoNames) — 한글 도시·동네 이름
 * ───────────────────────────────────────────────────────────── */
interface OpenMeteoResult {
  id?: number | string;
  name?: string;
  latitude?: number;
  longitude?: number;
  country?: string;
  admin1?: string;
  admin2?: string;
  feature_code?: string;
}

export function createOpenMeteoProvider(fetchImpl: typeof fetch = fetch): GeoProvider {
  const headers = { Accept: "application/json", "User-Agent": GEO_USER_AGENT };
  return {
    name: "osm",
    async search(q, opts) {
      const params = new URLSearchParams({
        name: q,
        count: String(Math.min(8, Math.max(1, opts?.limit ?? 6))),
        language: "ko",
        format: "json",
      });
      const res = await timedFetch(fetchImpl, `${OPEN_METEO_ENDPOINT}?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`openmeteo_search_${res.status}`);
      const data = (await res.json()) as { results?: OpenMeteoResult[] };
      const out: RawPlace[] = [];
      for (const r of data.results ?? []) {
        const lat = Number(r.latitude);
        const lng = Number(r.longitude);
        const name = (r.name || "").trim();
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !name) continue;
        const address = [r.admin1, r.country].filter(Boolean).join(", ");
        out.push({
          id: `geonames:${r.id ?? `${lat.toFixed(5)},${lng.toFixed(5)}`}`,
          name: name.slice(0, 120),
          address: address.slice(0, 240),
          lat,
          lng,
          source: "osm",
          category: r.feature_code,
          provider: "open-meteo",
          kind: r.feature_code,
          altNames: [name],
        });
      }
      return out;
    },
    async reverse() {
      return null;
    },
  };
}

/* ─────────────────────────────────────────────────────────────
 * 점수 · 병합 (한글 검색 정확도 보정)
 * ───────────────────────────────────────────────────────────── */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function normText(s: string): string {
  return (s || "").normalize("NFC").toLowerCase().replace(/[\s()[\]{}.,.'’`"·\-_/]/g, "");
}

function typeScore(p: RawPlace): number {
  const t = (p.kind || p.category || "").toLowerCase();
  const key = (p.osmKey || "").toLowerCase();
  if (["pplc"].includes(t)) return 46;
  if (["ppla"].includes(t)) return 44;
  if (["ppla2", "ppla3", "ppla4"].includes(t)) return 38;
  if (t === "city") return 42;
  if (["suburb", "quarter", "neighbourhood", "borough", "city_district", "district"].includes(t)) return 36;
  if (t === "administrative" || key === "boundary") return 34;
  if (["town"].includes(t)) return 34;
  if (["village", "hamlet", "ppl"].includes(t)) return 30;
  if (["pplx", "airport", "airp"].includes(t)) return 24;
  if (t === "island") return 32;
  if (t === "attraction") return 36;
  if (["castle", "palace", "monument", "memorial", "archaeological_site", "ruins", "fort", "historic"].includes(t)) return 34;
  if (["tower", "bridge", "lighthouse", "man_made"].includes(t)) return 30;
  if (["beach", "peak", "mountain_range", "waterfall", "lake", "bay", "glacier"].includes(t)) return 28;
  if (["museum", "arts_centre", "theatre", "viewpoint", "theme_park", "zoo", "aquarium", "gallery"].includes(t)) return 28;
  if (["place_of_worship", "temple", "cathedral", "church", "shrine"].includes(t)) return 24;
  if (["railway", "station", "halt", "tram_stop"].includes(t)) return 26;
  if (["park", "garden", "nature_reserve", "national_park", "recreation_ground"].includes(t)) return 18;
  if (["bus_stop", "bus_station", "bus"].includes(t)) return 6;
  if (["restaurant", "cafe", "bar", "fast_food", "pub", "food"].includes(t)) return 8;
  if (["phone", "post_box", "bench", "waste_basket", "toilets"].includes(t)) return 3;
  if (key === "highway") return 10;
  if (key === "landuse") return 14;
  if (key === "building") return 16;
  return 14;
}

function nameMatchScore(p: RawPlace, variants: string[], tokens: string[]): number {
  const names = [p.name, ...(p.altNames ?? [])].map(normText).filter(Boolean);
  let score = 0;
  for (const v of variants) {
    for (const n of names) {
      if (!n) continue;
      if (n === v) score = Math.max(score, 40);
      else if (n.startsWith(v) || (v.startsWith(n) && n.length >= Math.min(3, v.length))) score = Math.max(score, 28);
      else if (n.includes(v) || v.includes(n)) score = Math.max(score, 18);
    }
  }
  const haystack = [p.name, p.address, ...(p.altNames ?? [])].join(" ").toLowerCase();
  let overlap = 0;
  for (const tk of tokens) if (tk.length >= 2 && haystack.includes(tk)) overlap += 1;
  score += Math.min(12, overlap * 4);
  return score;
}

function scoreRawPlace(p: RawPlace, ctx: { variants: string[]; tokens: string[]; near?: { lat: number; lng: number }; hangulQuery: boolean }): number {
  let score = typeScore(p) + nameMatchScore(p, ctx.variants, ctx.tokens);
  if (p.provider === "nominatim") score += 4;
  else if (p.provider === "photon") score += 2;
  else if (p.provider === "open-meteo") score += 1;
  if (typeof p.importance === "number") score += Math.min(1, Math.max(0, p.importance)) * 14;
  if (ctx.hangulQuery && HANGUL_RE.test(p.name)) score += 3;
  if (ctx.near) {
    const d = haversineKm(ctx.near, p);
    if (d <= 20) score += 16;
    else if (d <= 80) score += 10;
    else if (d <= 300) score += 4;
  }
  return score;
}

function samePlace(a: RawPlace, b: RawPlace): boolean {
  if (haversineKm(a, b) > 1.2) return false;
  const an = normText(a.name);
  const bn = normText(b.name);
  if (!an || !bn) return false;
  if (an === bn || an.includes(bn) || bn.includes(an)) return true;
  // 영문/한글 이름이 다를 수 있으니 altNames끼리도 비교
  const alts = [a.name, ...(a.altNames ?? [])].map(normText);
  const blts = [b.name, ...(b.altNames ?? [])].map(normText);
  return alts.some((x) => blts.some((y) => x && y && (x === y || x.includes(y) || y.includes(x))));
}

function toGeoPlace(p: RawPlace): GeoPlace {
  const out: GeoPlace = { id: p.id, name: p.name, address: p.address, lat: p.lat, lng: p.lng, source: p.source, category: p.category };
  if (p.osmKey) out.osmKey = p.osmKey;
  return out;
}

export function rankAndMerge(raw: RawPlace[], q: string, opts: GeoSearchOptions = {}): GeoPlace[] {
  const original = (q || "").normalize("NFC").trim().replace(/\s+/g, " ");
  const tr = translateQuery(original);
  const variants = [...new Set([original, tr.changed ? tr.text : original].map(normText).filter(Boolean))];
  const rawTokens = `${original} ${tr.changed ? tr.text : ""}`.toLowerCase().split(/[\s,]+/).filter((t) => t.length >= 2);
  const ctx = { variants, tokens: [...new Set(rawTokens)], near: opts.near, hangulQuery: hasHangul(original) };
  const limit = Math.min(8, Math.max(1, opts.limit ?? 6));

  const scored = raw
    .map((p) => ({ p, score: scoreRawPlace(p, ctx) }))
    .sort((a, b) => b.score - a.score || a.p.name.length - b.p.name.length);

  const clusters: { lead: RawPlace; score: number }[] = [];
  for (const { p, score } of scored) {
    const hit = clusters.find((c) => samePlace(c.lead, p));
    if (hit) continue; // 이미 더 높은 점수의 대표가 있음
    clusters.push({ lead: p, score });
  }
  // 점수가 낮은 잡음(동명 카페·사무실·주차장 등)은 잘라 낸다 — 그래도 남는 게 없으면 원래 순위대로 돌려준다
  const strong = clusters.filter((c) => c.score >= 36);
  const kept = strong.length > 0 ? strong : clusters;
  return kept.slice(0, limit).map((c) => toGeoPlace(c.lead));
}

/* ─────────────────────────────────────────────────────────────
 * 멀티 프로바이더 검색 (병렬 호출 + 타임아웃 + 병합·순위)
 * ───────────────────────────────────────────────────────────── */
export interface MultiSearchResult {
  results: GeoPlace[];
  provider: string;
}

export async function searchMulti(q: string, opts: GeoSearchOptions = {}, fetchImpl: typeof fetch = fetch): Promise<MultiSearchResult> {
  const original = (q || "").normalize("NFC").trim().replace(/\s+/g, " ");
  const tr = translateQuery(original);
  const limit = Math.min(8, Math.max(1, opts.limit ?? 6));
  const perProvider = Math.min(10, Math.max(limit + 2, 6));
  const hangul = hasHangul(original);

  const photon = createPhotonProvider(fetchImpl);
  const nominatim = createNominatimProvider(fetchImpl);
  const openMeteo = createOpenMeteoProvider(fetchImpl);

  const safe = async (fn: () => Promise<RawPlace[]>): Promise<RawPlace[]> => {
    try {
      return await fn();
    } catch {
      return [];
    }
  };

  // 1차 병렬: Photon(원문 + 번역문) · Nominatim(번역문 우선, 없으면 원문) · Open-Meteo(원문)
  const nominatimQuery = tr.changed ? tr.text : original;
  const [photonOrig, photonTr, nominatimFirst, openMeteoRes] = await Promise.all([
    safe(() => photon.search(original, { near: opts.near, limit: perProvider }) as Promise<RawPlace[]>),
    tr.changed ? safe(() => photon.search(tr.text, { near: opts.near, limit: perProvider }) as Promise<RawPlace[]>) : Promise.resolve([] as RawPlace[]),
    safe(() => nominatim.search(nominatimQuery, { near: opts.near, limit: Math.min(8, perProvider) }) as Promise<RawPlace[]>),
    safe(() => openMeteo.search(original, { limit: 5 }) as Promise<RawPlace[]>),
  ]);

  let nominatimRes = nominatimFirst;
  // 번역문으로 Nominatim 결과가 없으면 원문(한글)으로 한 번 더 — 라우트의 간격 가드가 초당 1회를 지킨다
  if (nominatimRes.length === 0 && tr.changed) {
    nominatimRes = await safe(() => nominatim.search(original, { near: opts.near, limit: Math.min(8, perProvider) }) as Promise<RawPlace[]>);
  }

  const raw: RawPlace[] = [...nominatimRes, ...photonOrig, ...photonTr, ...openMeteoRes];
  const results = rankAndMerge(raw, original, { near: opts.near, limit });
  void hangul;
  return { results, provider: "multi" };
}

/** Google Maps 어댑터 — GOOGLE_MAPS_API_KEY 가 있을 때만 선택된다(현재는 키 없이 무료 멀티 프로바이더 사용) */
export function createGoogleProvider(apiKey: string, fetchImpl: typeof fetch = fetch): GeoProvider {
  return {
    name: "google",
    async search(q, opts) {
      const body: Record<string, unknown> = { textQuery: q, maxResultCount: Math.min(8, Math.max(1, opts?.limit ?? 6)), languageCode: "ko" };
      if (opts?.near) {
        body.locationBias = { circle: { center: { latitude: opts.near.lat, longitude: opts.near.lng }, radius: 50000 } };
      }
      const res = await timedFetch(fetchImpl, "https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.primaryType",
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`google_places_${res.status}`);
      const data = (await res.json()) as { places?: { id: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude: number; longitude: number }; primaryType?: string }[] };
      return (data.places ?? [])
        .filter((p) => p.location)
        .map((p) => ({
          id: `google:${p.id}`,
          name: (p.displayName?.text || p.formattedAddress || "장소").slice(0, 120),
          address: (p.formattedAddress || "").slice(0, 240),
          lat: p.location!.latitude,
          lng: p.location!.longitude,
          source: "google" as const,
          category: p.primaryType,
        }));
    },
    async reverse(lat, lng) {
      const res = await timedFetch(fetchImpl, `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=ko&key=${encodeURIComponent(apiKey)}`);
      if (!res.ok) throw new Error(`google_geocode_${res.status}`);
      const data = (await res.json()) as { results?: { place_id: string; formatted_address?: string; address_components?: { long_name: string; types: string[] }[]; geometry?: { location?: { lat: number; lng: number } } }[] };
      const first = data.results?.[0];
      if (!first) return null;
      const namePart = first.address_components?.find((c) => c.types.includes("point_of_interest") || c.types.includes("establishment"))?.long_name || first.formatted_address?.split(",")[0] || "장소";
      return {
        id: `google:${first.place_id}`,
        name: namePart.slice(0, 120),
        address: (first.formatted_address || "").slice(0, 240),
        lat: first.geometry?.location?.lat ?? lat,
        lng: first.geometry?.location?.lng ?? lng,
        source: "google",
      };
    },
  };
}

/** env 에 Google 키가 있으면 Google, 없으면 무료 멀티 프로바이더(Photon+Nominatim+Open-Meteo) */
export function pickProvider(env: Record<string, unknown> | undefined, fetchImpl: typeof fetch = fetch): GeoProvider {
  const key = typeof env?.GOOGLE_MAPS_API_KEY === "string" ? (env.GOOGLE_MAPS_API_KEY as string).trim() : "";
  if (key) return createGoogleProvider(key, fetchImpl);
  return createNominatimProvider(fetchImpl);
}

/** 검색 진입점 — Google 키가 있으면 Google, 없으면 멀티 프로바이더(한글 별칭·순위·병합) */
export async function searchPlaces(q: string, opts: GeoSearchOptions = {}, env?: Record<string, unknown>, fetchImpl: typeof fetch = fetch): Promise<MultiSearchResult> {
  const key = typeof env?.GOOGLE_MAPS_API_KEY === "string" ? (env.GOOGLE_MAPS_API_KEY as string).trim() : "";
  if (key) {
    const results = await createGoogleProvider(key, fetchImpl).search(q, opts);
    return { results, provider: "google" };
  }
  return searchMulti(q, opts, fetchImpl);
}
