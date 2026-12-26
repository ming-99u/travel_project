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

export interface AffiliateLink {
  id: string;
  dayId: string | null;
  partner: string;
  label: string;
  url: string;
  isActive: boolean;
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
  publication: PublicationMeta;
  hero: HeroMeta | null;
  hubIntro: string;
}
