/**
 * V2 공유 뷰 빌더 — "여행 전체를 한 페이지로" 공유할 때 쓰는 화이트리스트 DTO.
 *
 * 절대 포함하지 않는 것:
 *  - 예약 민감정보(booking_secrets: PNR·확인번호·체크인 코드·탑승객 영문명·전화·비밀 메모)
 *  - trips.privateMemo, items.note(개인 메모), stays.namePrivate·notePrivate, bookings.notePrivate
 *  - 지출 내역·결제자·정산 금액의 개별 행(비용은 합계만), 달력 자유 메모
 *  - 프로필 이메일·핸들 내부 값
 * 마지막에 redactDeep 으로 이메일·전화·PNR·예약번호 형태를 한 번 더 마스킹한다.
 */
import type { TripState, SegmentTransfer, TripSegment, FlightSummary, BookingStatus } from "@/lib/types";
import { redactDeep } from "@/lib/sensitive";
import { tripNights, weekdayKo } from "@/lib/format";
import { summarizeBudget, travelersOf } from "@/lib/budget";

export interface SharePostCard {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string | null;
}

export interface ShareView {
  title: string;
  subtitle: string;
  tagline: string;
  note: string;
  startDate: string;
  endDate: string;
  nights: number;
  daysCount: number;
  travelers: number;
  days: {
    no: number;
    date: string;
    weekday: string;
    title: string;
    summary: string;
    route: string;
    stay: string;
    food: string;
    items: {
      time: string;
      text: string;
      publicNote: string;
      placeName: string;
      address: string;
      lat: number | null;
      lng: number | null;
    }[];
    tips: { title: string; text: string }[];
  }[];
  stays: { name: string; period: string; nights: number; area: string; features: string[]; note: string }[];
  bookings: { name: string; dateLabel: string; status: BookingStatus }[];
  checklist: { group: string; items: string[] }[];
  segments: Pick<TripSegment, "id" | "kind" | "title" | "region" | "startDate" | "endDate" | "nights" | "daysLabel" | "audience" | "lat" | "lng" | "color">[];
  transfers: Pick<SegmentTransfer, "id" | "from" | "to" | "mode" | "durationLabel" | "distanceKm">[];
  flights: Pick<FlightSummary, "id" | "label" | "airline" | "flightNo" | "routeNote" | "dep" | "arr" | "transfer">[];
  parties: { name: string; start: string; end: string; color: string }[];
  budget: { planKrw: number; spentKrw: number; planPerPersonKrw: number; spentPerPersonKrw: number };
  posts: SharePostCard[];
  updatedAt: string | null;
}

/** 공유 페이지에 쓰는 안전한 숙소 이름 — 공개 별칭이 있으면 그것만, 없으면 "숙소 N" */
function stayNamePublic(s: TripState["stays"][number], idx: number): string {
  const alias = (s.namePublic || "").trim();
  if (s.isPublic && alias) return alias;
  return `숙소 ${idx + 1}`;
}

export function buildShareView(state: TripState, opts: { posts?: SharePostCard[]; updatedAt?: string | null } = {}): ShareView {
  const days = [...state.days].sort((a, b) => a.no - b.no);
  const budget = summarizeBudget(state);
  const view: ShareView = {
    title: state.trip.title,
    subtitle: state.trip.subtitle || "",
    tagline: state.trip.tagline || "",
    note: state.trip.note || "",
    startDate: state.trip.startDate,
    endDate: state.trip.endDate,
    nights: tripNights(state.trip.startDate, state.trip.endDate),
    daysCount: days.length,
    travelers: travelersOf(state),
    days: days.map((d) => ({
      no: d.no,
      date: d.date,
      weekday: weekdayKo(d.date),
      title: d.title,
      summary: d.summary || "",
      route: d.route || "",
      stay: d.stay || "",
      food: d.food || "",
      items: d.items
        .filter((it) => it.isPublic !== false)
        .map((it) => ({
          time: it.time || "",
          text: it.text || "",
          publicNote: it.publicNote || "",
          placeName: it.placeName || "",
          address: it.address || "",
          lat: typeof it.lat === "number" ? it.lat : null,
          lng: typeof it.lng === "number" ? it.lng : null,
        })),
      tips: d.tips.filter((t) => t.isPublic).map((t) => ({ title: t.title || "", text: t.text || "" })),
    })),
    stays: state.stays.map((s, i) => ({
      name: stayNamePublic(s, i),
      period: s.period || "",
      nights: s.nights || 0,
      area: s.area || "",
      features: s.features || [],
      note: s.publicNote || "",
    })),
    bookings: state.bookings.map((b) => ({ name: b.name || "예약", dateLabel: b.dateLabel || "", status: b.status })),
    checklist: state.checklists
      .map((g) => ({ group: g.title || "체크리스트", items: g.items.filter((i) => i.isPublic).map((i) => i.text) }))
      .filter((g) => g.items.length > 0),
    segments: state.segments.map((s) => ({
      id: s.id,
      kind: s.kind,
      title: s.title,
      region: s.region || "",
      startDate: s.startDate || "",
      endDate: s.endDate || "",
      nights: s.nights || 0,
      daysLabel: s.daysLabel || "",
      audience: s.audience || "",
      lat: typeof s.lat === "number" ? s.lat : null,
      lng: typeof s.lng === "number" ? s.lng : null,
      color: s.color || "",
    })),
    transfers: state.transfers.map((t) => ({ id: t.id, from: t.from, to: t.to, mode: t.mode, durationLabel: t.durationLabel || "", distanceKm: t.distanceKm ?? null })),
    flights: state.flights.map((f) => ({ id: f.id, label: f.label, airline: f.airline, flightNo: f.flightNo, routeNote: f.routeNote, dep: f.dep, arr: f.arr, transfer: f.transfer })),
    parties: state.parties.map((p) => ({ name: p.name, start: p.start, end: p.end, color: p.color })),
    budget: {
      planKrw: budget.planKrw,
      spentKrw: budget.spentKrw,
      planPerPersonKrw: budget.planPerPersonKrw,
      spentPerPersonKrw: budget.spentPerPersonKrw,
    },
    posts: opts.posts ?? [],
    updatedAt: opts.updatedAt ?? state.publication?.publishedAt ?? null,
  };
  return redactDeep(view).value;
}
