/**
 * 공개 스냅샷 빌더 — 화이트리스트만 읽는다 (스펙 §4.4·§5.5)
 *
 * 이 파일은 bookings · bookingSecrets · expenses · budget · checklists(비공개 항목) ·
 * privateMemo · stays.notePrivate · items.note 를 **읽지 않는다**.
 * 허브·일차 글에 들어가는 값만 골라 DTO 를 만들고, 마지막에 민감정보 스캔·마스킹을 한 번 더 한다.
 */
import type { TripState } from "@/lib/types";
import { longDate, monthDay, shortDate, tripNights, weekdayKo } from "@/lib/format";
import { redactDeep } from "@/lib/sensitive";
import { toRenderableAffiliates, type RenderableAffiliate } from "@/lib/affiliate";

export interface Crumb {
  name: string;
  href: string;
}

export interface SeriesTocItem {
  no: number;
  label: string;
  title: string;
  date: string;
  weekday: string;
  href: string;
}

export interface PublicItem {
  time: string;
  text: string;
  publicNote: string;
}

export interface PublicTip {
  title: string;
  text: string;
}

export interface PublicHub {
  kind: "hub";
  seriesNo: 0;
  handle: string;
  basePath: string;
  country: { slug: string; name: string };
  city: { slug: string; name: string };
  seriesSlug: string;
  title: string;
  heading: string;
  datesLabel: string;
  party: string;
  tagline: string;
  note: string;
  intro: string;
  summary: { days: number; nights: number; stays: number; modes: string[] };
  itineraryTable: {
    no: number;
    date: string;
    weekday: string;
    title: string;
    highlights: string;
    stay: string;
    href: string;
  }[];
  staysTable: { name: string; period: string; nights: number; area: string; features: string[]; note: string }[];
  checklist: { group: string; items: string[] }[];
  toc: SeriesTocItem[];
  affiliates: RenderableAffiliate[];
  hasAffiliate: boolean;
  breadcrumb: Crumb[];
  publishedAt: string | null;
  version: number;
}

export interface PublicDay {
  kind: "day";
  seriesNo: number;
  total: number;
  handle: string;
  basePath: string;
  country: { slug: string; name: string };
  city: { slug: string; name: string };
  seriesSlug: string;
  seriesTitle: string;
  date: string;
  weekday: string;
  title: string;
  heading: string;
  summary: string;
  routeText: string;
  stayLabel: string;
  food: string;
  intro: string;
  items: PublicItem[];
  tips: PublicTip[];
  prev: { no: number; title: string; href: string } | null;
  next: { no: number; title: string; href: string } | null;
  hubHref: string;
  toc: SeriesTocItem[];
  affiliates: RenderableAffiliate[];
  hasAffiliate: boolean;
  breadcrumb: Crumb[];
  publishedAt: string | null;
  version: number;
}

const MODE_LABEL: Record<string, string> = {
  train: "기차",
  car: "렌터카",
  flight: "비행기",
  bus: "버스·트램",
  ferry: "페리",
  walk: "도보",
};

export function modeLabel(mode: string): string {
  return MODE_LABEL[mode] ?? mode;
}

export function publicBase(state: TripState): string {
  const c = state.trip.country?.slug ?? "unknown";
  const city = state.trip.city?.slug ?? "unknown";
  return `/${c}/${city}/${state.trip.slug}`;
}

export function buildToc(state: TripState): SeriesTocItem[] {
  const base = publicBase(state);
  return state.days.map((d) => ({
    no: d.no,
    label: `#${d.no} ${d.no}일차`,
    title: d.title,
    date: d.date,
    weekday: weekdayKo(d.date),
    href: `${base}/day/${d.no}`,
  }));
}

function seriesTitle(state: TripState): string {
  return state.trip.title;
}

export function buildHub(state: TripState): PublicHub {
  const base = publicBase(state);
  const country = { slug: state.trip.country?.slug ?? "", name: state.trip.country?.name ?? "" };
  const city = { slug: state.trip.city?.slug ?? "", name: state.trip.city?.name ?? "" };
  const toc = buildToc(state);
  const days = [...state.days].sort((a, b) => a.no - b.no);
  const nights = tripNights(state.trip.startDate, state.trip.endDate);
  const modes = [...new Set(state.transfers.map((t) => modeLabel(t.mode)))];
  const party = state.parties[0]?.name ?? state.trip.subtitle;

  const itineraryTable = days.map((d) => {
    const highlights = d.items
      .filter((it) => it.isPublic)
      .slice(0, 3)
      .map((it) => it.text)
      .join(" · ");
    return {
      no: d.no,
      date: d.date,
      weekday: weekdayKo(d.date),
      title: d.title,
      highlights,
      stay: d.stay,
      href: `${base}/day/${d.no}`,
    };
  });

  const staysTable = state.stays
    .filter((s) => s.isPublic && s.namePublic)
    .map((s) => ({
      name: s.namePublic,
      period: `${monthDay(s.periodStart)}~${monthDay(s.periodEnd)}`,
      nights: s.nights,
      area: s.area,
      features: s.features,
      note: s.publicNote,
    }));

  const checklist = state.checklists
    .map((g) => ({ group: g.title, items: g.items.filter((i) => i.isPublic).map((i) => i.text) }))
    .filter((g) => g.items.length > 0);

  const affiliates = toRenderableAffiliates(state.affiliates.filter((a) => a.isActive && a.dayId === null));

  const hub: PublicHub = {
    kind: "hub",
    seriesNo: 0,
    handle: state.trip.handle,
    basePath: base,
    country,
    city,
    seriesSlug: state.trip.slug,
    title: state.trip.title,
    heading: `#0 ${state.trip.title} 전체 계획 · 동선 요약`,
    datesLabel: `${longDate(state.trip.startDate)} ~ ${monthDay(state.trip.endDate)}(${weekdayKo(state.trip.endDate)}) · ${nights}박 ${days.length}일`,
    party,
    tagline: state.trip.tagline,
    note: state.trip.note,
    intro: state.hubIntro,
    summary: { days: days.length, nights, stays: staysTable.length, modes },
    itineraryTable,
    staysTable,
    checklist,
    toc,
    affiliates,
    hasAffiliate: affiliates.length > 0,
    breadcrumb: [
      { name: "홈", href: "/" },
      { name: country.name, href: `/${country.slug}` },
      { name: city.name, href: `/${country.slug}/${city.slug}` },
      { name: seriesTitle(state), href: base },
    ],
    publishedAt: state.publication.publishedAt,
    version: state.publication.version,
  };
  return redactDeep(hub).value;
}

export function buildDay(state: TripState, no: number): PublicDay | null {
  const days = [...state.days].sort((a, b) => a.no - b.no);
  const day = days.find((d) => d.no === no);
  if (!day) return null;
  const base = publicBase(state);
  const country = { slug: state.trip.country?.slug ?? "", name: state.trip.country?.name ?? "" };
  const city = { slug: state.trip.city?.slug ?? "", name: state.trip.city?.name ?? "" };
  const toc = buildToc(state);
  const prevDay = days.find((d) => d.no === no - 1) ?? null;
  const nextDay = days.find((d) => d.no === no + 1) ?? null;
  // 그날의 제휴 슬롯( dayId ) — 없으면 허브(여행) 슬롯을 쓰지 않는다 (글마다 기준)
  const affiliates = toRenderableAffiliates(
    state.affiliates.filter((a) => a.isActive && a.dayId === day.id),
  );

  const dto: PublicDay = {
    kind: "day",
    seriesNo: no,
    total: days.length,
    handle: state.trip.handle,
    basePath: base,
    country,
    city,
    seriesSlug: state.trip.slug,
    seriesTitle: state.trip.title,
    date: day.date,
    weekday: weekdayKo(day.date),
    title: day.title,
    heading: `#${no} ${no}일차 · ${day.title}`,
    summary: day.summary,
    routeText: day.route,
    stayLabel: day.stay,
    food: day.food,
    intro: day.intro,
    items: day.items
      .filter((it) => it.isPublic)
      .map((it) => ({ time: it.time, text: it.text, publicNote: it.publicNote })),
    tips: day.tips.filter((t) => t.isPublic).map((t) => ({ title: t.title, text: t.text })),
    prev: prevDay ? { no: prevDay.no, title: prevDay.title, href: `${base}/day/${prevDay.no}` } : null,
    next: nextDay ? { no: nextDay.no, title: nextDay.title, href: `${base}/day/${nextDay.no}` } : null,
    hubHref: base,
    toc,
    affiliates,
    hasAffiliate: affiliates.length > 0,
    breadcrumb: [
      { name: "홈", href: "/" },
      { name: country.name, href: `/${country.slug}` },
      { name: city.name, href: `/${country.slug}/${city.slug}` },
      { name: seriesTitle(state), href: base },
      { name: `#${no} ${no}일차`, href: `${base}/day/${no}` },
    ],
    publishedAt: state.publication.publishedAt,
    version: state.publication.version,
  };
  return redactDeep(dto).value;
}

export function dayDateLabel(iso: string): string {
  return `${longDate(iso)} ${weekdayKo(iso)}`.trim();
}

export { shortDate };
