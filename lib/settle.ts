/**
 * 사람별 결제 합계 → 더치페이 정산 (프로토타입 settle(byPayer) 이식)
 * byPayer: { 결제자: 원 단위 합계 }
 * 반환: [갚을 사람, 받을 사람, 금액][]  (1원 미만 차이는 버린다)
 */
export type Settlement = [from: string, to: string, amount: number];

export function settle(byPayer: Record<string, number>): Settlement[] {
  const ids = Object.keys(byPayer).filter((k) => k);
  if (ids.length < 2) return [];
  const tot = ids.reduce((a, k) => a + byPayer[k], 0);
  const avg = tot / ids.length;
  const cr: [string, number][] = [];
  const db: [string, number][] = [];
  for (const k of ids) {
    const v = byPayer[k] - avg;
    if (v > 1) cr.push([k, v]);
    else if (v < -1) db.push([k, -v]);
  }
  const out: Settlement[] = [];
  while (cr.length && db.length) {
    const c = cr[0];
    const d = db[0];
    const m = Math.min(c[1], d[1]);
    out.push([d[0], c[0], Math.round(m)]);
    c[1] -= m;
    d[1] -= m;
    if (c[1] < 1) cr.shift();
    if (d[1] < 1) db.shift();
  }
  return out;
}

/** 지출 목록 → 결제자별 합계 (원화 환산 기준) */
export function sumByPayer(expenses: { payer: string; amountKrw: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of expenses) {
    if (!e.payer) continue;
    out[e.payer] = (out[e.payer] ?? 0) + e.amountKrw;
  }
  return out;
}

/** 지출 1건 → 원화 환산 (환율은 기록 시점의 fx 스냅샷) */
export function expenseKrw(amount: number, currency: string, fx: Record<string, number>): number {
  if (currency === "KRW") return Math.round(amount);
  const rate = fx[currency] ?? 1;
  return Math.round(amount * rate);
}
