"use client";

import { useMemo, useState } from "react";
import type { TabProps } from "@/components/planner/types";
import { expenseKrw, settle, sumByPayer } from "@/lib/settle";
import { formatAud, formatKrw, formatManwon } from "@/lib/format";

export default function BudgetTab({ state, update }: TabProps) {
  const [form, setForm] = useState({ name: "", amount: "", currency: "AUD", categoryId: state.budget[0]?.id ?? "", payer: "본인", spentOn: "" });
  const [audAmount, setAudAmount] = useState("100");
  const rate = state.fx.AUD ?? 900;

  const spentByCat = useMemo(() => {
    const m: Record<string, number> = {};
    for (const e of state.expenses) m[e.categoryId] = (m[e.categoryId] ?? 0) + expenseKrw(e.amount, e.currency, state.fx);
    return m;
  }, [state.expenses, state.fx]);

  const totalPlan = state.budget.reduce((a, g) => a + g.planKrw, 0);
  const totalSpent = state.expenses.reduce((a, e) => a + expenseKrw(e.amount, e.currency, state.fx), 0);
  const pct = totalPlan ? Math.min(100, Math.round((totalSpent / totalPlan) * 100)) : 0;

  const byPayer = sumByPayer(state.expenses.map((e) => ({ payer: e.payer, amountKrw: expenseKrw(e.amount, e.currency, state.fx) })));
  const settlements = settle(byPayer);
  const payerNames = [...new Set([...Object.keys(byPayer), "본인", "동행"])];
  const catName = (id: string) => state.budget.find((b) => b.id === id)?.name ?? "기타";
  const dayLabel = (id: string | null) => (id ? state.days.find((d) => d.id === id)?.no ?? null : null);

  return (
    <div className="space-y-4">
      {/* 요약 */}
      <div className="card p-4 md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs" style={{ color: "var(--muted)" }}>계획 예산</p>
            <p className="font-serif text-3xl font-extrabold">{formatManwon(totalPlan)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs" style={{ color: "var(--muted)" }}>지금까지 지출</p>
            <p className={`font-serif text-3xl font-extrabold ${totalSpent > totalPlan ? "text-red-700" : ""}`}>{formatKrw(totalSpent)}</p>
            <p className="text-xs" style={{ color: "var(--muted)" }}>남은 예산 {formatKrw(totalPlan - totalSpent)}</p>
          </div>
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--line)]">
          <div className={`h-full rounded-full ${totalSpent > totalPlan ? "bg-red-600" : "bg-[var(--teal)]"}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{pct}% 사용 · 환율은 기록 시점 환율로 원화 환산해요</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        {/* 카테고리 */}
        <section className="card p-4">
          <h3 className="label">카테고리별 계획 · 지출</h3>
          <ul className="mt-3 space-y-3">
            {state.budget.map((g, i) => {
              const spent = spentByCat[g.id] ?? 0;
              const over = spent > g.planKrw;
              const w = g.planKrw ? Math.min(100, Math.round((spent / g.planKrw) * 100)) : 0;
              return (
                <li key={g.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <input className="input w-36 font-bold" value={g.name} aria-label="카테고리 이름" onChange={(e) => update((d) => { d.budget[i].name = e.target.value; })} />
                    <label className="flex items-center gap-1 text-sm">
                      <input
                        className="input w-20 text-right"
                        type="number"
                        min={0}
                        value={g.planKrw / 10000}
                        aria-label="계획 (만원)"
                        onChange={(e) => update((d) => { d.budget[i].planKrw = Math.round((Number(e.target.value) || 0) * 10000); })}
                      />
                      만원
                    </label>
                    <span className={`ml-auto text-sm font-bold ${over ? "text-red-700" : ""}`}>
                      {formatKrw(spent)} <span className="font-normal" style={{ color: "var(--muted)" }}>/ {formatManwon(g.planKrw)}</span>
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[var(--line)]">
                    <div className={`h-full rounded-full ${over ? "bg-red-600" : ""}`} style={{ width: `${w}%`, background: over ? undefined : g.color }} />
                  </div>
                  <input className="input mt-1 text-xs" value={g.note} placeholder="메모" onChange={(e) => update((d) => { d.budget[i].note = e.target.value; })} />
                </li>
              );
            })}
          </ul>
        </section>

        {/* 지출 추가 + 목록 */}
        <section className="card p-4">
          <h3 className="label">지출 추가</h3>
          <form
            className="mt-2 grid grid-cols-2 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Number(form.amount);
              if (!form.name.trim() || !Number.isFinite(amount) || amount <= 0) return;
              update((d) => {
                d.expenses.push({
                  id: `e-${Date.now().toString(36)}`,
                  dayId: null,
                  name: form.name.trim(),
                  amount,
                  currency: form.currency,
                  categoryId: form.categoryId || d.budget[0]?.id || "",
                  payer: form.payer.trim() || "본인",
                  spentOn: form.spentOn,
                });
              });
              setForm({ ...form, name: "", amount: "" });
            }}
          >
            <input className="input col-span-2" placeholder="지출 이름 (예: 저녁 식사)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="input" placeholder="금액" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <select className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} aria-label="통화">
              {Object.keys(state.fx).concat("KRW").filter((v, i, a) => a.indexOf(v) === i).map((cur) => (
                <option key={cur} value={cur}>{cur}</option>
              ))}
            </select>
            <select className="input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} aria-label="카테고리">
              {state.budget.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <input className="input" value={form.payer} placeholder="결제자" list="payer-list" onChange={(e) => setForm({ ...form, payer: e.target.value })} />
            <datalist id="payer-list">
              {payerNames.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <input className="input" type="date" value={form.spentOn} onChange={(e) => setForm({ ...form, spentOn: e.target.value })} aria-label="날짜" />
            <button type="submit" className="btn-primary">추가</button>
          </form>

          <h3 className="label mt-4">지출 내역 {state.expenses.length}건</h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {state.expenses.map((e, i) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[var(--line)] px-2.5 py-1.5">
                <span className="font-bold">{e.name}</span>
                <span>
                  {e.currency === "KRW" ? formatKrw(e.amount) : formatAud(e.amount)}
                  <span style={{ color: "var(--muted)" }}> ≈ {formatKrw(expenseKrw(e.amount, e.currency, state.fx))}</span>
                </span>
                <span className="text-xs" style={{ color: "var(--muted)" }}>
                  {catName(e.categoryId)} · {e.payer}
                  {dayLabel(e.dayId) ? ` · ${dayLabel(e.dayId)}일차` : ""}
                  {e.spentOn ? ` · ${e.spentOn}` : ""}
                </span>
                <button type="button" className="ml-auto text-xs text-red-700 underline" onClick={() => update((d) => { d.expenses.splice(i, 1); })}>삭제</button>
              </li>
            ))}
            {state.expenses.length === 0 ? <li className="text-xs" style={{ color: "var(--muted)" }}>아직 기록한 지출이 없어요.</li> : null}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 결제자별 정산 */}
        <section className="card p-4">
          <h3 className="label">사람별 결제 · 더치페이 정산</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {Object.entries(byPayer).map(([p, v]) => (
              <li key={p} className="flex justify-between">
                <span>{p}</span>
                <b>{formatKrw(v)}</b>
              </li>
            ))}
            {Object.keys(byPayer).length === 0 ? <li className="text-xs" style={{ color: "var(--muted)" }}>지출을 추가하면 결제자별 합계가 나와요.</li> : null}
          </ul>
          {settlements.length > 0 ? (
            <div className="mt-3 rounded-xl bg-[var(--paper)] p-3 text-sm">
              <p className="text-xs font-bold">정산하면</p>
              <ul className="mt-1 space-y-1">
                {settlements.map(([from, to, amt]) => (
                  <li key={`${from}-${to}`}>
                    <b>{from}</b> → <b>{to}</b> {formatKrw(amt)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* 환율 */}
        <section className="card p-4">
          <h3 className="label">환율 (AUD ↔ KRW)</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span>1 AUD =</span>
            <input
              className="input w-28 text-right"
              type="number"
              min={1}
              value={rate}
              aria-label="AUD 환율"
              onChange={(e) => update((d) => { d.fx.AUD = Math.max(1, Number(e.target.value) || 1); })}
            />
            <span>원</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <input className="input w-28 text-right" inputMode="decimal" value={audAmount} onChange={(e) => setAudAmount(e.target.value)} aria-label="호주달러 금액" />
            <span>AUD ≈</span>
            <b>{formatKrw((Number(audAmount) || 0) * rate)}</b>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <input
              className="input w-36 text-right"
              inputMode="decimal"
              value={String(Math.round((Number(audAmount) || 0) * rate))}
              readOnly
              aria-label="원화 금액"
            />
            <span>원 ≈</span>
            <b>{formatAud(rate ? (Number(audAmount) || 0) : 0)}</b>
          </div>
          <label className="mt-4 block text-xs">
            <span className="label">예산 참고 메모</span>
            <textarea className="input mt-1 min-h-16" value={state.trip.budgetNote} onChange={(e) => update((d) => { d.trip.budgetNote = e.target.value; })} />
          </label>
        </section>
      </div>
    </div>
  );
}
