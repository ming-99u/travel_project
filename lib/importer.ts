/**
 * 프로토타입 HTML/JSON 임포터 (스펙 §7)
 * - 업로드한 HTML 의 JS·CSS 는 절대 실행하지 않는다. <script id="state"> JSON 문자열만 꺼내 JSON.parse 한다.
 * - 문자열은 전부 untrusted text 로 다루고, 저장 전에 민감정보(이메일·전화·PNR·예약번호…)를 `•••` 로 지운다.
 * - 숙소(stays) → 구간 카드·이동수단, subtitle → 동행 기간, 항공 편명 → 항공 요약을 자동 파생한다.
 */
import type {
  Booking,
  BudgetCategory,
  ChecklistGroup,
  Day,
  Expense,
  FlightSummary,
  SegmentTransfer,
  SourceLink,
  Stay,
  TripParty,
  TripSegment,
  TripState,
} from "@/lib/types";
import { redactSensitive, type SensitiveKind } from "@/lib/sensitive";
import { addDays, diffDays, parseISODate } from "@/lib/format";

export class ImportError extends Error {}

export interface ImportReport {
  sourceKind: "html_state" | "json";
  counts: {
    days: number;
    items: number;
    tips: number;
    bookings: number;
    checklists: number;
    checklistItems: number;
    budget: number;
    stays: number;
    sources: number;
    expenses: number;
  };
  derived: { segments: number; transfers: number; flights: number; parties: number };
  warnings: string[];
  redactions: { path: string; kinds: SensitiveKind[]; count: number }[];
  totalRedacted: number;
}

const MAX_CHARS = 2_000_000;
const MAX_DAYS = 60;
const MAX_ITEMS = 3000;
const PALETTE = ["#e03131", "#d97706", "#2563eb", "#7c3aed", "#0f766e", "#be185d", "#4d7c0f"];

type Raw = Record<string, unknown>;

function asString(v: unknown, max = 5000): string {
  if (v == null) return "";
  const s = typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "";
  return s.slice(0, max);
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

/** HTML 본문에서 <script id="state" type="application/json"> JSON 만 꺼낸다 */
export function extractStateFromHtml(html: string): unknown {
  const m = html.match(/<script[^>]*\bid=["']state["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) throw new ImportError('플래너 파일에서 <script id="state"> 데이터를 찾지 못했어요. 이 플래너가 맞는지 확인해 주세요.');
  const body = m[1].trim();
  try {
    return JSON.parse(body);
  } catch {
    throw new ImportError("state 데이터가 JSON 형식이 아니에요. 파일이 잘리지 않았는지 확인해 주세요.");
  }
}

function detectSource(input: string): { raw: unknown; sourceKind: "html_state" | "json" } {
  const text = input.trim();
  if (!text) throw new ImportError("파일이나 붙여넣은 내용이 비어 있어요.");
  if (text.length > MAX_CHARS) throw new ImportError("파일이 너무 커요(2MB 이하만 불러올 수 있어요).");
  if (text.startsWith("{")) {
    try {
      return { raw: JSON.parse(text), sourceKind: "json" };
    } catch {
      throw new ImportError("JSON 을 읽지 못했어요. 프로토타입의 'JSON 복사' 내용 전체를 붙여넣었는지 확인해 주세요.");
    }
  }
  return { raw: extractStateFromHtml(text), sourceKind: "html_state" };
}

function parsePeriod(period: string, year: number): { start: string; end: string; nights: number } {
  const nums = [...period.matchAll(/(\d{1,2})\s*\/\s*(\d{1,2})/g)].map((m) => ({ m: Number(m[1]), d: Number(m[2]) }));
  if (nums.length < 2) return { start: "", end: "", nights: 0 };
  const startYear = year;
  const endYear = nums[1].m < nums[0].m ? year + 1 : year;
  const start = `${startYear}-${String(nums[0].m).padStart(2, "0")}-${String(nums[0].d).padStart(2, "0")}`;
  const end = `${endYear}-${String(nums[1].m).padStart(2, "0")}-${String(nums[1].d).padStart(2, "0")}`;
  return { start, end, nights: Math.max(0, diffDays(start, end)) };
}

function inferMode(text: string): SegmentTransfer["mode"] {
  if (/렌터카|운전|고속도로|해안도로|드라이브/.test(text)) return "car";
  if (/열차|전철|기차|KTX/.test(text)) return "train";
  if (/버스|트램/.test(text)) return "bus";
  if (/페리|배편|유람선/.test(text)) return "ferry";
  if (/비행기|항공|공항|출발|도착/.test(text)) return "flight";
  if (/도보|걸어/.test(text)) return "walk";
  return "car";
}

function dayNoForDate(days: Day[], date: string): number {
  if (!date) return 0;
  const exact = days.find((d) => d.date === date);
  if (exact) return exact.no;
  const before = days.filter((d) => d.date <= date);
  return before.length ? before[before.length - 1].no : 1;
}

interface RedactionLog {
  path: string;
  kinds: SensitiveKind[];
  count: number;
}

function makeSanitizer() {
  const log: RedactionLog[] = [];
  let total = 0;
  const clean = (path: string, value: string): string => {
    const r = redactSensitive(value);
    if (r.redacted > 0) {
      log.push({ path, kinds: r.kinds, count: r.redacted });
      total += r.redacted;
    }
    return r.text;
  };
  return { clean, log, get total() { return total; } };
}

/**
 * 프로토타입 state(HTML 또는 JSON 문자열) → TripState + 미리보기 리포트
 * 순수 함수라 브라우저와 서버(/api/import/preview)에서 같이 쓴다.
 */
export function parsePlannerInput(
  input: string,
  opts: { now?: number } = {},
): { state: TripState; report: ImportReport } {
  const { raw, sourceKind } = detectSource(input);
  if (!raw || typeof raw !== "object") throw new ImportError("여행 데이터를 읽지 못했어요.");
  const src = raw as Raw;
  const tripRaw = (src.trip ?? {}) as Raw;
  const title = asString(tripRaw.title, 120).trim();
  const startDate = asString(tripRaw.start, 20);
  const endDate = asString(tripRaw.end, 20);
  const rawDays = asArray(src.days);
  if (!title) throw new ImportError("여행 제목(trip.title)이 없어요.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw new ImportError("여행 기간(trip.start, trip.end)을 YYYY-MM-DD 로 찾지 못했어요.");
  }
  if (rawDays.length === 0) throw new ImportError("일정(days)이 비어 있어요.");
  if (rawDays.length > MAX_DAYS) throw new ImportError(`일정이 너무 많아요(최대 ${MAX_DAYS}일).`);

  const s = makeSanitizer();
  const warnings: string[] = [];

  // 1) 날짜순 정렬 → no 1..N
  const sortedRaw = [...rawDays].sort((a, b) =>
    asString((a as Raw).date).localeCompare(asString((b as Raw).date)),
  );
  const originalOrder = rawDays.map((d) => asString((d as Raw).id)).join(",");
  const sortedOrder = sortedRaw.map((d) => asString((d as Raw).id)).join(",");
  if (originalOrder !== sortedOrder) {
    warnings.push("원본의 일정 순서가 날짜와 달라 날짜 오름차순으로 다시 정렬했어요.");
  }

  let itemCount = 0;
  let tipCount = 0;
  const days: Day[] = [];
  const itemExpenses: Expense[] = [];

  sortedRaw.forEach((dRaw, di) => {
    const d = dRaw as Raw;
    const dayId = asString(d.id) || `d${di + 1}`;
    const date = asString(d.date, 10);
    const items = asArray(d.items).map((iRaw, ii) => {
      const it = iRaw as Raw;
      if (itemCount >= MAX_ITEMS) return null;
      itemCount++;
      const id = asString(it.id) || `${dayId}-i${ii + 1}`;
      // items[].exp[] → expenses
      for (const eRaw of asArray(it.exp)) {
        const e = eRaw as Raw;
        itemExpenses.push({
          id: `exp-${id}-${itemExpenses.length + 1}`,
          dayId,
          name: s.clean(`days.${dayId}.items.${id}.exp.name`, asString(e.name, 120)),
          amount: Number(e.amt) || 0,
          currency: asString(e.cur, 8) || "KRW",
          categoryId: asString(e.cat, 40),
          payer: s.clean(`days.${dayId}.items.${id}.exp.payer`, asString(e.payer, 40)),
          spentOn: date,
        });
      }
      return {
        id,
        time: s.clean(`days.${dayId}.items.${id}.time`, asString(it.time, 40)),
        text: s.clean(`days.${dayId}.items.${id}.text`, asString(it.text, 300)),
        note: s.clean(`days.${dayId}.items.${id}.note`, asString(it.note, 500)),
        publicNote: "",
        done: Boolean(it.done),
        isPublic: true,
      };
    }).filter(Boolean) as Day["items"];

    const tips = asArray(d.tips).map((tRaw, ti) => {
      const t = tRaw as Raw;
      tipCount++;
      const id = asString(t.id) || `${dayId}-t${ti + 1}`;
      return {
        id,
        title: s.clean(`days.${dayId}.tips.${id}.title`, asString(t.title, 120)),
        text: s.clean(`days.${dayId}.tips.${id}.text`, asString(t.text, 1000)),
        isPublic: false,
      };
    });

    days.push({
      id: dayId,
      no: di + 1,
      date,
      title: s.clean(`days.${dayId}.title`, asString(d.title, 120)),
      summary: s.clean(`days.${dayId}.summary`, asString(d.summary, 300)),
      route: s.clean(`days.${dayId}.route`, asString(d.route, 500)),
      stay: s.clean(`days.${dayId}.stay`, asString(d.stay, 120)),
      food: s.clean(`days.${dayId}.food`, asString(d.food, 300)),
      intro: "",
      items,
      tips,
    });
  });

  // 2) 숙소 → 구간 카드·이동수단 파생
  const year = parseISODate(startDate).getUTCFullYear();
  const staysRaw = asArray(src.stays);
  const stays: Stay[] = staysRaw.map((sRaw, i) => {
    const st = sRaw as Raw;
    const p = parsePeriod(asString(st.period), year);
    return {
      id: asString(st.id) || `s${i + 1}`,
      namePrivate: s.clean(`stays.${i}.place`, asString(st.place, 120)),
      namePublic: "",
      period: s.clean(`stays.${i}.period`, asString(st.period, 60)),
      periodStart: p.start,
      periodEnd: p.end,
      nights: p.nights,
      area: "",
      notePrivate: s.clean(`stays.${i}.note`, asString(st.note, 500)),
      publicNote: "",
      isPublic: false,
      features: [],
    };
  });

  const segments: TripSegment[] = stays.map((st, i) => ({
    id: `seg-${i + 1}`,
    kind: "stay",
    title: st.namePrivate || `구간 ${i + 1}`,
    region: "",
    startDate: st.periodStart || startDate,
    endDate: st.periodEnd || st.periodStart || startDate,
    nights: st.nights,
    daysLabel: st.periodStart ? `${dayNoForDate(days, st.periodStart)}일차` : "",
    audience: "일행",
    lat: null,
    lng: null,
    color: PALETTE[i % PALETTE.length],
    stayId: st.id,
  }));
  const lastStay = stays[stays.length - 1];
  segments.push({
    id: `seg-${segments.length + 1}`,
    kind: "return",
    title: "귀국",
    region: "",
    startDate: lastStay?.periodEnd || endDate,
    endDate: addDays(endDate, 1),
    nights: 0,
    daysLabel: `${days.length}일차`,
    audience: "일행",
    lat: null,
    lng: null,
    color: "#e03131",
    stayId: null,
  });

  // 3) 구간 사이 이동수단 추정 — 두 구간 사이 날짜의 route 문자열 키워드
  const transfers: SegmentTransfer[] = [];
  for (let i = 0; i < segments.length - 1; i++) {
    const a = segments[i];
    const b = segments[i + 1];
    const routeText = days
      .filter((d) => d.date >= a.startDate && d.date <= b.startDate)
      .map((d) => `${d.route} ${d.items.map((it) => it.text).join(" ")}`)
      .join(" ");
    const mode: SegmentTransfer["mode"] = b.kind === "return" ? "flight" : inferMode(routeText);
    transfers.push({
      id: `tr-${i + 1}`,
      from: i + 1,
      to: i + 2,
      mode,
      durationLabel: "",
      distanceKm: null,
      note: "",
    });
  }

  // 4) 항공 편명 → 항공 요약 (편명은 비민감 정보. 시간·공항은 사용자 확인 필요)
  const flightNos: { no: string; date: string; time: string; text: string }[] = [];
  for (const d of days) {
    for (const it of d.items) {
      const m = it.text.match(/\b([A-Z]{2}\s?\d{2,4})\b/);
      if (m) flightNos.push({ no: m[1].replace(/\s/g, ""), date: d.date, time: it.time, text: it.text });
    }
  }
  const uniqFlights = flightNos.filter((f, i, arr) => arr.findIndex((x) => x.no === f.no) === i);
  const flights: FlightSummary[] = uniqFlights.slice(0, 2).map((f, i) => ({
    id: `fl-${i + 1}`,
    label: i === 0 ? "가는 편" : "오는 편",
    airline: "",
    flightNo: f.no,
    routeNote: "",
    dep: `${f.date} ${f.time}`.trim(),
    arr: "",
    transfer: f.text.slice(0, 60),
    pricePerPersonKrw: null,
  }));
  if (flights.length > 0) {
    warnings.push("항공 편명을 찾아 항공 카드를 만들었어요. 공항·도착 시각은 인포그래픽 화면에서 확인해 주세요.");
  }

  // 5) 동행 기간
  const subtitle = s.clean("trip.subtitle", asString(tripRaw.subtitle, 200));
  const mPeople = subtitle.match(/(\d)\s*인/);
  const parties: TripParty[] = [
    {
      id: "pt-1",
      name: mPeople ? `${mPeople[1]}인 여행` : "일행",
      start: startDate,
      end: addDays(endDate, 1),
      color: "#e46a4f",
    },
  ];

  // 6) 예약·체크리스트·예산·지출·공식 링크
  const bookings: Booking[] = asArray(src.bookings).map((bRaw, i) => {
    const b = bRaw as Raw;
    const prio = asString(b.prio, 1);
    return {
      id: asString(b.id) || `b${i + 1}`,
      name: s.clean(`bookings.${i}.name`, asString(b.name, 120)),
      dateLabel: s.clean(`bookings.${i}.date`, asString(b.date, 60)),
      prio: (["1", "2", "3"].includes(prio) ? prio : "2") as Booking["prio"],
      status: ([0, 1, 2].includes(Number(b.status)) ? Number(b.status) : 0) as Booking["status"],
      notePrivate: s.clean(`bookings.${i}.note`, asString(b.note, 1000)),
    };
  });

  const checklists: ChecklistGroup[] = asArray(src.checklists).map((cRaw, i) => {
    const c = cRaw as Raw;
    const cid = asString(c.id) || `c${i + 1}`;
    return {
      id: cid,
      title: s.clean(`checklists.${cid}.title`, asString(c.title, 120)),
      items: asArray(c.items).map((iRaw, ii) => {
        const it = iRaw as Raw;
        return {
          id: asString(it.id) || `${cid}-${ii + 1}`,
          text: s.clean(`checklists.${cid}.items.${ii}`, asString(it.text, 300)),
          done: Boolean(it.done),
          isPublic: false,
        };
      }),
    };
  });

  const budget: BudgetCategory[] = asArray(src.budget).map((gRaw, i) => {
    const g = gRaw as Raw;
    return {
      id: asString(g.id) || `g${i + 1}`,
      name: s.clean(`budget.${i}.name`, asString(g.name, 80)),
      planKrw: Math.round((Number(g.plan) || 0) * 10000),
      note: s.clean(`budget.${i}.note`, asString(g.note, 200)),
      color: PALETTE[i % PALETTE.length],
    };
  });

  const extraExpenses: Expense[] = asArray(src.extraExp).map((eRaw, i) => {
    const e = eRaw as Raw;
    const date = asString(e.date, 10);
    return {
      id: `extra-${i + 1}`,
      dayId: date && days.some((d) => d.date === date) ? days.find((d) => d.date === date)!.id : null,
      name: s.clean(`extraExp.${i}.name`, asString(e.name, 120)),
      amount: Number(e.amt) || 0,
      currency: asString(e.cur, 8) || "KRW",
      categoryId: asString(e.cat, 40),
      payer: s.clean(`extraExp.${i}.payer`, asString(e.payer, 40)),
      spentOn: date,
    };
  });
  const expenses = [...itemExpenses, ...extraExpenses];

  const sources: SourceLink[] = asArray(src.sources).map((rRaw, i) => {
    const r = rRaw as Raw;
    return {
      id: asString(r.id) || `r${i + 1}`,
      title: s.clean(`sources.${i}.title`, asString(r.title, 160)),
      url: asString(r.url, 500),
      note: s.clean(`sources.${i}.note`, asString(r.note, 200)),
    };
  });

  const fx: Record<string, number> = {};
  const fxRaw = (src.fx ?? {}) as Raw;
  for (const [k, v] of Object.entries(fxRaw)) {
    const num = Number(v);
    if (num > 0) fx[k] = num;
  }
  if (Object.keys(fx).length === 0) fx.AUD = 900;

  const stamp = opts.now ?? Date.now();
  const id = `imported-${stamp.toString(36)}`;
  const checklistItems = checklists.reduce((a, c) => a + c.items.length, 0);

  const state: TripState = {
    schema: 1,
    trip: {
      id,
      slug: `${id}`,
      handle: "me",
      title,
      subtitle,
      startDate,
      endDate,
      timezone: "Asia/Seoul",
      tagline: s.clean("trip.tagline", asString(tripRaw.tagline, 200)),
      note: s.clean("trip.note", asString(tripRaw.note, 500)),
      budgetNote: s.clean("budgetNote", asString(src.budgetNote, 500)),
      privateMemo: s.clean("memo", asString(src.memo, 5000)),
      country: null,
      city: null,
      status: "planning",
      visibility: "private",
    },
    fx,
    days,
    stays,
    bookings,
    checklists,
    budget,
    expenses,
    sources,
    segments,
    transfers,
    flights,
    parties,
    affiliates: [],
    picks: [],
    publication: { version: 0, publishedAt: null },
    hero: null,
    hubIntro: "",
  };

  warnings.push("국가·도시가 비어 있어요. 발행 전에 국가(예: 호주)와 도시(예: 멜버른)를 골라 주세요.");
  if (s.total > 0) {
    warnings.push(`민감정보 의심 ${s.total}곳을 '•••' 로 지웠어요. 미리보기에서 확인해 주세요.`);
  }

  const report: ImportReport = {
    sourceKind,
    counts: {
      days: days.length,
      items: itemCount,
      tips: tipCount,
      bookings: bookings.length,
      checklists: checklists.length,
      checklistItems,
      budget: budget.length,
      stays: stays.length,
      sources: sources.length,
      expenses: expenses.length,
    },
    derived: {
      segments: segments.length,
      transfers: transfers.length,
      flights: flights.length,
      parties: parties.length,
    },
    warnings,
    redactions: s.log,
    totalRedacted: s.total,
  };

  return { state, report };
}
