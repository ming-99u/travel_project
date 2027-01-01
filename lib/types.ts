/** 여행 플래너 데이터 모델 (db/migrations/0001_init.sql 과 같은 이름·의미) */

export type BookingStatus = 0 | 1 | 2; // 0 미확인 · 1 진행 중 · 2 완료
export type TransferMode = "train" | "car" | "flight" | "bus" | "ferry" | "walk";

export interface Destination {
  slug: string;
  name: string;
  code?: string;
}

export interface TripMeta {
  id: string;
  slug: string;
  handle: string;
  title: string;
  subtitle: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (마지막 숙박일)
  timezone: string;
  tagline: string;
  note: string;
  budgetNote: string;
  /** 자유 메모 — 절대 공개하지 않는다 (trips.private_memo) */
  privateMemo: string;
  country: Destination | null;
  city: Destination | null;
  status: "planning" | "active" | "past" | "archived";
  visibility: "private" | "unlisted" | "public";
  /** N빵 인원(기본 1). 비용 1인당 계산에 쓴다 (V2) */
  travelers?: number;
}

export interface ItineraryItem {
  id: string;
  time: string;
  text: string;
  /** 개인 메모 (비공개) */
  note: string;
  /** 공개 글로 내보낼 때만 쓰는 메모 */
  publicNote: string;
  done: boolean;
  isPublic: boolean;
  /** V2: 지도에서 검색·클릭으로 추가한 장소 좌표 (선택) */
  lat?: number | null;
  lng?: number | null;
  placeName?: string;
  address?: string;
  /** V2-09: 장소 종류 (OSM osm_value · 예: attraction, restaurant, hotel) — 지도 팝업의 한글 배지에 쓴다 */
  category?: string;
}

export interface DayTip {
  id: string;
  title: string;
  text: string;
  isPublic: boolean;
}

export interface Day {
  id: string;
  /** 1..N — 날짜 오름차순으로 다시 매긴 표시 번호 (#n) */
  no: number;
  date: string;
  title: string;
  summary: string;
  route: string;
  stay: string;
  food: string;
  /** 사람이 쓴 도입부 (공개 허브·일차 글) */
  intro: string;
  items: ItineraryItem[];
  tips: DayTip[];
}

export interface Stay {
  id: string;
  /** 비공개 이름 (stays.name_private) */
  namePrivate: string;
  /** 공개 글로 내보내는 별칭 (없으면 공개 표에서 빠진다) */
  namePublic: string;
  period: string;
  periodStart: string;
  periodEnd: string;
  nights: number;
  area: string;
  notePrivate: string;
  publicNote: string;
  isPublic: boolean;
  features: string[];
}

export interface Booking {
  id: string;
  name: string;
  dateLabel: string;
  prio: "1" | "2" | "3";
  status: BookingStatus;
  notePrivate: string;
}

/** 민감정보 — TripState 와 다른 저장소(localStorage 키 분리 / D1 booking_secrets)에만 둔다 */
export interface BookingSecret {
  pnr: string;
  confirmationNo: string;
  checkinCode: string;
  passengerNames: string;
  phone: string;
  notes: string;
}
export type BookingSecrets = Record<string, BookingSecret>;

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  /** 허브(#0) '공개용 체크리스트'로 내보낼 항목 */
  isPublic: boolean;
}

export interface ChecklistGroup {
  id: string;
  title: string;
  items: ChecklistItem[];
}

export interface BudgetCategory {
  id: string;
  name: string;
  planKrw: number;
  note: string;
  color: string;
}

export interface Expense {
  id: string;
  dayId: string | null;
  name: string;
  amount: number; // 원 통화 금액
  currency: string; // AUD / KRW
  categoryId: string;
  payer: string;
  spentOn: string; // YYYY-MM-DD (빈 문자열 허용)
  /** V2: 결제 여부 체크 */
  paid?: boolean;
}

/** V2: 여행별 블로그 글 (D1 tp_posts) */
export interface TripPost {
  id: string;
  tripId: string;
  slug: string;
  title: string;
  excerpt: string;
  bodyMd: string;
  coverUrl: string | null;
  dayNo: number | null;
  tags: string;
  status: "draft" | "published";
  affiliateDisclosure: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** V2: 안(Option) 요약 */
export interface TripOptionSummary {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  updatedAt: string;
  summary: {
    title: string;
    startDate: string;
    endDate: string;
    days: number;
    nights: number;
    items: number;
    planKrw: number;
    spentKrw: number;
  };
}

/** V2: 내 여행 목록 카드 */
export interface MyTripSummary {
  id: string;
  slug: string;
  title: string;
  startDate: string;
  endDate: string;
  days: number;
  items: number;
  nights: number;
  planKrw: number;
  spentKrw: number;
  shareEnabled: boolean;
  shareToken: string | null;
  /** 공동 편집 역할 (없으면 소유자) */
  role?: "owner" | "editor";
  updatedAt: string;
  createdAt: string;
}

export interface SourceLink {
  id: string;
  title: string;
  url: string;
  note: string;
}

export interface TripSegment {
  id: string;
  kind: "stay" | "return";
  title: string;
  region: string;
  startDate: string;
  endDate: string;
  nights: number;
  daysLabel: string;
  audience: string;
  lat: number | null;
  lng: number | null;
  color: string;
  stayId?: string | null;
}

export interface SegmentTransfer {
  id: string;
  /** 카드 번호 기준 (1..N) */
  from: number;
  to: number;
  mode: TransferMode;
  durationLabel: string;
  distanceKm: number | null;
  note: string;
}

export interface FlightSummary {
  id: string;
  label: string;
  airline: string;
  flightNo: string;
  routeNote: string;
  dep: string;
  arr: string;
  transfer: string;
  /** 렌더 옵션 includeAmounts=true 일 때만 표시 (기본 비표시) */
  pricePerPersonKrw: number | null;
}

export interface TripParty {
  id: string;
  name: string;
  start: string;
  end: string;
  color: string;
}

export type AffiliateCategoryKey = "hotel" | "flight" | "tour" | "ticket" | "usim" | "car";

export interface AffiliateLink {
  id: string;
  dayId: string | null;
  partner: string;
  label: string;
  url: string;
  isActive: boolean;
  /** 숙소/항공/투어/티켓/유심/렌터카 (관리자 공개 여행 예약 항목용) */
  category?: AffiliateCategoryKey;
  /** 연결된 예약 항목 id (bookings[].id) — 예약번호 등 민감정보는 넣지 않는다 */
  bookingId?: string | null;
  /** product=특정 상품 링크, search=검색·목록 진입 링크 */
  linkKind?: "product" | "search";
}

export type PickCategory = AffiliateCategoryKey;
export type PickStatus = "picked" | "booked"; // 골라둠 · 예약완료

/**
 * 일자별 골라놓기 — 계획 중에 숙소·렌터카·투어 상품 링크를 날짜에 기록해 두고
 * 나중에 그 링크로 들어가 결제한다. 본인 플래너 전용(비공개 기본)이며
 * 공개 블로그 글에는 운영자 제휴 링크와 함께 나가지 않는다.
 */
export interface DayPick {
  id: string;
  dayId: string;
  category: PickCategory;
  label: string;
  url: string;
  memo: string;
  status: PickStatus;
  /** 기록한 날짜 YYYY-MM-DD */
  createdAt: string;
}

export interface PublicationMeta {
  version: number;
  publishedAt: string | null;
}

export interface HeroMeta {
  templateKey: string;
  preset: string;
  savedAt: string;
}

export interface TripState {
  schema: 1;
  trip: TripMeta;
  fx: Record<string, number>;
  days: Day[];
  stays: Stay[];
  bookings: Booking[];
  checklists: ChecklistGroup[];
  budget: BudgetCategory[];
  expenses: Expense[];
  sources: SourceLink[];
  segments: TripSegment[];
  transfers: SegmentTransfer[];
  flights: FlightSummary[];
  parties: TripParty[];
  affiliates: AffiliateLink[];
  /** 일자별 골라놓기 (구버전 문서에는 없을 수 있어 읽을 때 보정) */
  picks: DayPick[];
  publication: PublicationMeta;
  hero: HeroMeta | null;
  hubIntro: string;
}
