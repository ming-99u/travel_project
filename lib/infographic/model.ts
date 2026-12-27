/**
 * buildInfographicModel — 인포그래픽 렌더 입력을 화이트리스트로만 만든다 (스펙 §5.4.1)
 *
 * 읽는 것: trips 공개 메타, trip_segments, segment_transfers, trip_parties, flight_summaries.
 * 읽지 않는 것: bookings, bookingSecrets, expenses, budget, checklists, privateMemo, items.note.
 * 텍스트 필드는 렌더 직전 민감정보 스캔을 한 번 더 통과시켜 PNR·이메일·전화·여권번호 형태를 `•••` 로 마스킹한다.
 */
import type { TripState, TripSegment, SegmentTransfer, TransferMode } from "@/lib/types";
import {
  MODE_LABEL,
  PRESETS,
  TEMPLATES,
  type PresetKey,
  type TemplateKey,
} from "@/lib/infographic/templates";
import { redactSensitive } from "@/lib/sensitive";
import { addDays, monthDay, parseISODate, shortDate, tripNights, weekdayKo } from "@/lib/format";

export interface InfographicOptions {
  template: TemplateKey;
  preset: PresetKey;
  mergeSameCity: boolean;
  showFlightCards: boolean;
  showPartyBar: boolean;
  showPhotos: boolean;
  includeAmounts: boolean;
  watermark: boolean;
  titleOverride?: string;
  subtitleOverride?: string;
}

export const DEFAULT_INFOGRAPHIC_OPTIONS: InfographicOptions = {
  template: "ivory-editorial",
  preset: "editorial",
  mergeSameCity: true,
  showFlightCards: true,
  showPartyBar: true,
  showPhotos: true,
  includeAmounts: false,
  watermark: false,
};

export interface ModelSegment {
  no: number;
  kind: "stay" | "return";
  title: string;
  region: string;
  nights: number;
  dateRange: string;
  daysLabel: string;
  audience: string;
  lat: number | null;
  lng: number | null;
  color: string;
}

export interface ModelTransfer {
  from: number;
  to: number;
  mode: TransferMode;
  modeLabel: string;
  durationLabel: string;
  distanceKm: number | null;
  note: string;
}

export interface ModelFlight {
  label: string;
  airline: string;
  flightNo: string;
  routeNote: string;
  dep: string;
  arr: string;
  transfer: string;
  price: string | null;
}

export interface ModelParty {
  name: string;
  start: string;
  end: string;
  startDate: string;
  endDate: string;
  color: string;
}

export interface InfographicModel {
  template: TemplateKey;
  preset: PresetKey;
  width: number;
  height: number;
  compact: boolean;
  title: string;
  subtitle: string;
  showPhotos: boolean;
  showFlightCards: boolean;
  showPartyBar: boolean;
  segments: ModelSegment[];
  transfers: ModelTransfer[];
  flights: ModelFlight[];
  parties: ModelParty[];
  disclaimer: string;
  watermark: string | null;
  hasAmounts: boolean;
  dataHash: string;
}

export const INFOGRAPHIC_DISCLAIMER =
  "이동 시간은 대략치예요. 항공 시간·가격은 예약 시점 기준이며 실제와 다를 수 있어요. 지도는 실제 위치를 기준으로 한 개략도예요.";

const KO_DATE = (iso: string) => {
  const d = parseISODate(iso);
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${weekdayKo(iso)})`;
};

function dateRangeLabel(start: string, end: string): string {
  if (!start && !end) return "";
  if (!end || start === end) return start ? shortDate(start) : "";
  const a = shortDate(start);
  const b = shortDate(end);
  return `${a}~${b}`;
}

function daysLabelFor(state: TripState, start: string, end: string): string {
  if (!start) return "";
  // 숙박일(체크인~체크아웃 전날) 기준으로 일차를 찾는다. 체크아웃 날은 이동일이라 빠진다.
  let inRange = state.days.filter((d) => d.date >= start && d.date < (end || addDays(start, 1)));
  if (inRange.length === 0) inRange = state.days.filter((d) => d.date >= start && d.date <= (end || start));
  if (inRange.length === 0) return "";
  const a = inRange[0].no;
  const b = inRange[inRange.length - 1].no;
  return a === b ? `${a}일차` : `${a}~${b}일차`;
}

function clean(text: string): string {
  return redactSensitive(text).text;
}

function hashString(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

export function buildInfographicModel(state: TripState, options: Partial<InfographicOptions> = {}): InfographicModel {
  const opts: InfographicOptions = { ...DEFAULT_INFOGRAPHIC_OPTIONS, ...options };
  const tpl = TEMPLATES[opts.template] ?? TEMPLATES["ivory-editorial"];
  const preset = PRESETS[opts.preset] ?? PRESETS.editorial;

  const sorted = [...state.segments].sort((a, b) => {
    // sort_order 는 배열 순서(=카드 번호)로 관리한다. 귀국 카드는 항상 마지막
    const ar = a.kind === "return" ? 1 : 0;
    const br = b.kind === "return" ? 1 : 0;
    return ar - br;
  });

  // 같은 도시 연속 숙박 합치기 (예: 멜버른 2박 + 멜버른 1박 → 멜버른 3박)
  type Group = { segments: TripSegment[] };
  const groups: Group[] = [];
  for (const seg of sorted) {
    const last = groups[groups.length - 1];
    if (
      opts.mergeSameCity &&
      seg.kind === "stay" &&
      last &&
      last.segments[last.segments.length - 1]?.kind === "stay" &&
      last.segments[last.segments.length - 1].title === seg.title
    ) {
      last.segments.push(seg);
    } else {
      groups.push({ segments: [seg] });
    }
  }

  const segments: ModelSegment[] = groups.map((g, i) => {
    const first = g.segments[0];
    const last = g.segments[g.segments.length - 1];
    const nights = g.segments.reduce((a, s) => a + (Number(s.nights) || 0), 0);
    const start = first.startDate || "";
    const end = last.endDate || start;
    const computedDays = g.segments.length > 1 ? daysLabelFor(state, start, end) : "";
    return {
      no: i + 1,
      kind: first.kind,
      title: clean(first.title),
      region: clean(first.region),
      nights,
      dateRange: dateRangeLabel(start, end),
      daysLabel: computedDays || clean(first.daysLabel) || daysLabelFor(state, start, end),
      audience: clean(first.audience),
      lat: typeof first.lat === "number" ? first.lat : null,
      lng: typeof first.lng === "number" ? first.lng : null,
      color: tpl.monochrome ? tpl.accent : first.color || tpl.accent,
    };
  });

  // 합친 구간에 맞춰 이동수단 다시 잇기
  const oldToNew = new Map<number, number>();
  groups.forEach((g, gi) => g.segments.forEach((s, si) => oldToNew.set(sorted.indexOf(s) + 1, gi + 1)));

  const transfers: ModelTransfer[] = [];
  for (let i = 1; i < segments.length; i++) {
    const found = state.transfers
      .filter((t) => oldToNew.get(t.from) === i && oldToNew.get(t.to) === i + 1)
      .sort((a, b) => a.from - b.from)[0];
    if (found) {
      transfers.push({
        from: i,
        to: i + 1,
        mode: found.mode,
        modeLabel: MODE_LABEL[found.mode] ?? found.mode,
        durationLabel: clean(found.durationLabel),
        distanceKm: found.distanceKm,
        note: clean(found.note),
      });
    } else {
      transfers.push({ from: i, to: i + 1, mode: "car", modeLabel: MODE_LABEL.car, durationLabel: "", distanceKm: null, note: "" });
    }
  }

  const flights: ModelFlight[] = state.flights.map((f) => ({
    label: clean(f.label),
    airline: clean(f.airline),
    flightNo: clean(f.flightNo),
    routeNote: clean(f.routeNote),
    dep: clean(f.dep),
    arr: clean(f.arr),
    transfer: clean(f.transfer),
    price:
      opts.includeAmounts && typeof f.pricePerPersonKrw === "number" && f.pricePerPersonKrw > 0
        ? `1인 편도 ${f.pricePerPersonKrw.toLocaleString("ko-KR")}원`
        : null,
  }));

  const nights = tripNights(state.trip.startDate, state.trip.endDate);
  const partyNames = state.parties.map((p) => p.name).filter(Boolean);
  const partyLabel = partyNames.length ? partyNames.join(" · ") : state.trip.subtitle;
  const defaultSubtitle = `${KO_DATE(state.trip.startDate)} 출발 → ${KO_DATE(addDays(state.trip.endDate, 1))} 도착 · ${nights}박 ${state.days.length}일${partyLabel ? ` · ${partyLabel}` : ""}`;

  const parties: ModelParty[] = state.parties.map((p) => {
    const parse = (v: string) => {
      const m = v.match(/(\d{1,2})\s*\/\s*(\d{1,2})/);
      if (!m) return "";
      const year = parseISODate(state.trip.startDate).getUTCFullYear();
      return `${year}-${String(m[1]).padStart(2, "0")}-${String(m[2]).padStart(2, "0")}`;
    };
    const startDate = parse(p.start) || state.trip.startDate;
    let endDate = parse(p.end) || addDays(state.trip.endDate, 1);
    if (endDate < startDate) endDate = `${parseISODate(endDate).getUTCFullYear() + 1}-${endDate.slice(5)}`;
    return {
      name: clean(p.name),
      start: clean(p.start),
      end: clean(p.end),
      startDate,
      endDate,
      color: tpl.monochrome ? tpl.accent : p.color || tpl.accent,
    };
  });

  const model: InfographicModel = {
    template: tpl.key,
    preset: preset.key,
    width: preset.w,
    height: preset.h,
    compact: preset.compact,
    title: clean(opts.titleOverride?.trim() || `${state.trip.title} 여행 동선`),
    subtitle: clean(opts.subtitleOverride?.trim() || defaultSubtitle),
    showPhotos: Boolean(opts.showPhotos),
    showFlightCards: Boolean(opts.showFlightCards),
    showPartyBar: Boolean(opts.showPartyBar),
    segments,
    transfers,
    flights,
    parties,
    disclaimer: INFOGRAPHIC_DISCLAIMER,
    watermark: opts.watermark ? `@${state.trip.handle} · travel.mmiinngg.com` : null,
    hasAmounts: opts.includeAmounts && flights.some((f) => f.price),
    dataHash: "",
  };
  model.dataHash = hashString(JSON.stringify({ ...model, dataHash: "" }));
  return model;
}
