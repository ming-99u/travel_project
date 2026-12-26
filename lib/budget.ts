/**
 * V2 비용 요약 (순수 함수 · 서버 API·클라이언트 UI·테스트 공용)
 * - 원화 환산은 lib/settle.ts 의 expenseKrw(기록 시점 fx 스냅샷) 규칙을 그대로 쓴다.
 * - 카테고리별 · 일차별 · 결제자별 · 인원별(N빵) 합계와 결제 여부(paid)를 함께 계산한다.
 */
import type { TripState } from "@/lib/types";
import { expenseKrw } from "@/lib/settle";

export interface CategoryBudget {
  planKrw: number;
  spentKrw: number;
}

export interface BudgetSummary {
  /** 계획 예산 합계(원) */
  planKrw: number;
  /** 모든 지출 합계(원) */
  spentKrw: number;
  /** 결제 완료(paid=true) 지출 합계 */
  paidKrw: number;
  /** 아직 결제하지 않은(paid=false) 지출 합계 */
  unpaidKrw: number;
  remainingKrw: number;
  count: number;
  paidCount: number;
  unpaidCount: number;
  /** N빵 인원(최소 1) */
  travelers: number;
  planPerPersonKrw: number;
  spentPerPersonKrw: number;
  byCategory: Record<string, CategoryBudget>;
  /** dayId → 원화 지출 합계. 일정 외 지출은 "none" */
  byDay: Record<string, number>;
  byPayer: Record<string, number>;
  /** spent_on 기준 YYYY-MM-DD → 합계 */
  byDate: Record<string, number>;
}

export function travelersOf(state: TripState): number {
  const n = Number(state.trip.travelers);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

export function isPaid(e: { paid?: boolean }): boolean {
  return e.paid !== false; // paid 필드가 없는 기존 데이터는 결제 완료로 본다
}

export function summarizeBudget(state: TripState): BudgetSummary {
  const travelers = travelersOf(state);
  const byCategory: Record<string, CategoryBudget> = {};
  for (const b of state.budget) byCategory[b.id] = { planKrw: b.planKrw, spentKrw: 0 };
  const byDay: Record<string, number> = {};
  const byPayer: Record<string, number> = {};
  const byDate: Record<string, number> = {};
  let spentKrw = 0;
  let paidKrw = 0;
  let unpaidKrw = 0;
  let paidCount = 0;
  let unpaidCount = 0;

  for (const e of state.expenses) {
    const krw = expenseKrw(e.amount || 0, e.currency || "KRW", state.fx || {});
    spentKrw += krw;
    if (isPaid(e)) {
      paidKrw += krw;
      paidCount += 1;
    } else {
      unpaidKrw += krw;
      unpaidCount += 1;
    }
    if (e.categoryId) {
      if (!byCategory[e.categoryId]) byCategory[e.categoryId] = { planKrw: 0, spentKrw: 0 };
      byCategory[e.categoryId].spentKrw += krw;
    }
    const dk = e.dayId || "none";
    byDay[dk] = (byDay[dk] ?? 0) + krw;
    if (e.payer) byPayer[e.payer] = (byPayer[e.payer] ?? 0) + krw;
    if (e.spentOn) byDate[e.spentOn] = (byDate[e.spentOn] ?? 0) + krw;
  }

  const planKrw = state.budget.reduce((a, b) => a + (b.planKrw || 0), 0);
  return {
    planKrw,
    spentKrw,
    paidKrw,
    unpaidKrw,
    remainingKrw: planKrw - spentKrw,
    count: state.expenses.length,
    paidCount,
    unpaidCount,
    travelers,
    planPerPersonKrw: Math.round(planKrw / travelers),
    spentPerPersonKrw: Math.round(spentKrw / travelers),
    byCategory,
    byDay,
    byPayer,
    byDate,
  };
}

/** 여러 통화를 KRW 기준으로 환산해 표시할 때 쓰는 기본 참고 환율(1 외화 = ?원). 사용자가 수정한다. */
export const DEFAULT_FX: Record<string, number> = {
  KRW: 1,
  USD: 1450,
  EUR: 1580,
  JPY: 9.5,
  AUD: 950,
  GBP: 1880,
  NZD: 880,
  THB: 42,
  VND: 0.056,
  SGD: 1080,
  TWD: 44,
  CNY: 198,
  HKD: 186,
  PHP: 25,
  MYR: 330,
  CHF: 1700,
  CAD: 1050,
};

export const FX_CURRENCIES = Object.keys(DEFAULT_FX).filter((c) => c !== "KRW");

/** 통화 금액 표기: 알려진 기호가 있으면 기호, 없으면 코드 */
export function formatMoney(amount: number, currency: string): string {
  if (currency === "KRW") return `${Math.round(amount).toLocaleString("ko-KR")}원`;
  const symbol: Record<string, string> = { AUD: "A$", EUR: "€", USD: "$", JPY: "¥", GBP: "£", NZD: "NZ$", THB: "฿", VND: "₫", SGD: "S$", TWD: "NT$", CNY: "¥", HKD: "HK$", PHP: "₱", MYR: "RM", CHF: "CHF ", CAD: "C$" };
  const num = amount.toLocaleString("ko-KR", { maximumFractionDigits: currency === "VND" || currency === "JPY" ? 0 : 2 });
  return symbol[currency] ? `${symbol[currency]}${num}` : `${num} ${currency}`;
}
