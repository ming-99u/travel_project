/**
 * 일자별 골라놓기 (DayPick) 도우미
 *
 * 계획할 때 일자별로 숙소·렌터카·투어상품을 검색해서 바로 골라 기록해 두고,
 * 나중에 그 링크로 들어가 결제하는 흐름이다.
 *
 * 규칙 (2026-12-27 사용자 확정)
 * - 계획 단계의 카테고리 검색 링크는 전부 세시간전 제휴 링크다.
 *   도시·카테고리 제휴 템플릿이 아직 없으면 일반(비제휴) 예약 링크로
 *   대체하지 않는다 — 검색 칩을 비우고, 관리자가 템플릿을 추가할 수 있는
 *   구조(lib/monetization.ts AFFILIATE_CATEGORIES + 환경변수)만 둔다.
 * - 사용자가 직접 붙여넣어 저장한 상품 링크는 본인 기록이다.
 * - 골라놓기는 본인 플래너 전용이다. 공개 공유·블로그 글에는 운영자
 *   제휴 검색 링크가 붙지 않으며, 골라놓기도 기본은 숨긴다.
 *   (관리자 공개 여행이거나 사용자가 명시적으로 공유를 켠 경우에만
 *    본인이 저장한 라벨·링크를 보여줄 수 있다 — publicPicks 참조)
 */

import { guardAffiliateUrl } from "./affiliate";
import { operatorAffiliateLinks, type OperatorAffiliateLink } from "./monetization";
import type { DayPick, PickCategory, PickStatus, TripState } from "./types";

export const PICK_CATEGORIES: { key: PickCategory; label: string }[] = [
  { key: "hotel", label: "숙소" },
  { key: "car", label: "렌터카" },
  { key: "tour", label: "투어" },
  { key: "ticket", label: "티켓" },
  { key: "flight", label: "항공" },
  { key: "usim", label: "유심" },
];

export function pickCategoryLabel(key: PickCategory): string {
  return PICK_CATEGORIES.find((c) => c.key === key)?.label ?? key;
}

export const PICK_STATUS_LABEL: Record<PickStatus, string> = {
  picked: "골라둠",
  booked: "예약완료",
};

/**
 * 플래너 일자별 검색 진입 링크 — 전부 세시간전 제휴 링크다.
 * 템플릿이 없는 도시·카테고리는 빈 배열이 되어 칩이 표시되지 않는다
 * (일반 예약 링크로 대체하지 않음). 관리자는 환경변수 템플릿
 * (NEXT_PUBLIC_AFFILIATE_*_URL, {city} 치환)으로 도시를 늘릴 수 있다.
 */
export function plannerSearchLinks(city: string): OperatorAffiliateLink[] {
  return operatorAffiliateLinks(city);
}

export interface PickInput {
  dayId: string;
  category: PickCategory;
  label: string;
  url: string;
  memo?: string;
}

export type PickValidation =
  | { ok: true; value: { category: PickCategory; label: string; url: string; memo: string } }
  | { ok: false; reason: string };

export function validatePickInput(input: PickInput): PickValidation {
  const label = input.label.trim().slice(0, 80);
  const url = input.url.trim();
  const memo = (input.memo ?? "").trim().slice(0, 200);
  if (!label) return { ok: false, reason: "상품 이름을 적어 주세요." };
  if (!url) return { ok: false, reason: "상품 링크를 붙여넣어 주세요." };
  const guard = guardAffiliateUrl(url);
  if (!guard.ok) return { ok: false, reason: guard.reason ?? "주소 형식이 올바르지 않아요." };
  if (!PICK_CATEGORIES.some((c) => c.key === input.category)) {
    return { ok: false, reason: "카테고리를 골라 주세요." };
  }
  return { ok: true, value: { category: input.category, label, url, memo } };
}

export function picksOf(state: Pick<TripState, "picks"> | { picks?: DayPick[] }): DayPick[] {
  return Array.isArray(state.picks) ? state.picks : [];
}

export function picksForDay(state: { picks?: DayPick[] }, dayId: string): DayPick[] {
  return picksOf(state).filter((p) => p.dayId === dayId);
}

/** 골라놓기 추가 — 검증 실패 시 이유를 돌려주고 상태를 바꾸지 않는다. */
export function addPick(
  state: TripState,
  input: PickInput,
  opts: { id?: string; today?: string } = {},
): { ok: true; pick: DayPick } | { ok: false; reason: string } {
  const v = validatePickInput(input);
  if (!v.ok) return v;
  if (!state.days.some((d) => d.id === input.dayId)) {
    return { ok: false, reason: "날짜를 찾을 수 없어요." };
  }
  const pick: DayPick = {
    id: opts.id ?? `pick-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    dayId: input.dayId,
    category: v.value.category,
    label: v.value.label,
    url: v.value.url,
    memo: v.value.memo,
    status: "picked",
    createdAt: opts.today ?? new Date().toISOString().slice(0, 10),
  };
  if (!Array.isArray(state.picks)) state.picks = [];
  state.picks.push(pick);
  return { ok: true, pick };
}

export function removePick(state: TripState, pickId: string): boolean {
  const before = picksOf(state).length;
  state.picks = picksOf(state).filter((p) => p.id !== pickId);
  return state.picks.length !== before;
}

export function togglePickStatus(state: TripState, pickId: string): PickStatus | null {
  const pick = picksOf(state).find((p) => p.id === pickId);
  if (!pick) return null;
  pick.status = pick.status === "picked" ? "booked" : "picked";
  return pick.status;
}

/**
 * 공개 공유에 보여줄 골라놓기 — 기본은 전부 숨긴다.
 * 관리자 공개 여행이거나 사용자가 명시적으로 공유를 켠 경우에만
 * 본인이 저장한 라벨·링크를 보여준다. 운영자 제휴 검색 링크는
 * 이 경로로 절대 나가지 않는다(블로그 규칙과 동일).
 */
export function publicPicks(
  state: { picks?: DayPick[] },
  opts: { isOperatorTrip?: boolean; sharePicks?: boolean } = {},
): DayPick[] {
  if (!opts.isOperatorTrip && !opts.sharePicks) return [];
  return picksOf(state);
}
