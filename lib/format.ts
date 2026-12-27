/** 날짜·숫자 표기 도우미 (모두 Asia/Seoul 기준의 순수 함수) */

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "2027-02-19" → Date (UTC 자정 기준으로 파싱해 시간대 흔들림을 막는다) */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function weekdayKo(iso: string): string {
  if (!iso) return "";
  return WEEKDAYS[parseISODate(iso).getUTCDay()];
}

/** "2027-02-19" → "2/19(금)" */
export function shortDate(iso: string): string {
  if (!iso) return "";
  const dt = parseISODate(iso);
  return `${dt.getUTCMonth() + 1}/${dt.getUTCDate()}(${weekdayKo(iso)})`;
}

/** "2027-02-19" → "2027.02.19(금)" */
export function longDate(iso: string): string {
  if (!iso) return "";
  return `${iso.replaceAll("-", ".")}(${weekdayKo(iso)})`;
}

/** 기간 한 줄 표기: 같은 달이면 "2027.02.19(금)–26(금)", 같은 해면 "2027.02.19(금)–03.02(화)" */
export function dateRange(startIso: string, endIso: string): string {
  if (!startIso || !endIso) return longDate(startIso || endIso);
  if (startIso === endIso) return longDate(startIso);
  const [sy, sm] = startIso.split("-");
  const [ey, em, ed] = endIso.split("-");
  if (sy === ey && sm === em) return `${longDate(startIso)}–${ed}(${weekdayKo(endIso)})`;
  if (sy === ey) return `${longDate(startIso)}–${em}.${ed}(${weekdayKo(endIso)})`;
  return `${longDate(startIso)}–${longDate(endIso)}`;
}

/** "2027-02-19" → "2/19" */
export function monthDay(iso: string): string {
  if (!iso) return "";
  const dt = parseISODate(iso);
  return `${dt.getUTCMonth() + 1}/${dt.getUTCDate()}`;
}

export function addDays(iso: string, days: number): string {
  const dt = parseISODate(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffDays(fromIso: string, toIso: string): number {
  return Math.round((parseISODate(toIso).getTime() - parseISODate(fromIso).getTime()) / 86400000);
}

/** 오늘(한국 날짜)과 여행 시작일 사이 남은 일수 — 음수면 여행 중/지난 여행 */
export function dday(startIso: string, now: Date = new Date()): number {
  const kst = new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  return diffDays(kst, startIso);
}

export function tripNights(startIso: string, endIso: string): number {
  return Math.max(0, diffDays(startIso, endIso));
}

export function formatKrw(v: number): string {
  return `${Math.round(v).toLocaleString("ko-KR")}원`;
}

/** 계획 금액은 만원 단위로 보여 준다 (예: 2,800,000 → "280만원") */
export function formatManwon(krw: number): string {
  const man = krw / 10000;
  return `${Number.isInteger(man) ? man.toLocaleString("ko-KR") : man.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}만원`;
}

export function formatAud(v: number): string {
  return `A$${v.toLocaleString("en-AU", { maximumFractionDigits: 2 })}`;
}

export function formatNumber(v: number): string {
  return v.toLocaleString("ko-KR");
}
