"use client";

import { useMemo, useRef, useState } from "react";
import type { TabProps } from "@/components/planner/types";
import { expenseKrw, settle } from "@/lib/settle";
import { formatKrw, formatManwon, formatAud } from "@/lib/format";
import { DEFAULT_FX, FX_CURRENCIES, formatMoney, isPaid, summarizeBudget } from "@/lib/budget";

export default function BudgetTab({ state, update }: TabProps) {
  const initialCurrency = Object.keys(state.fx).find((c) => c !== "KRW") || "KRW";
  const [form, setForm] = useState({ name: "", amount: "", currency: initialCurrency, categoryId: state.budget[0]?.id ?? "", payer: "본인", spentOn: "", dayId: "", paid: true });
  const [newCat, setNewCat] = useState("");
  const [formErr, setFormErr] = useState("");
  const nameRef = useRef<HTMLInputElement | null>(null);
  const amountRef = useRef<HTMLInputElement | null>(null);
  const [newFxCur, setNewFxCur] = useState("EUR");
  const [newFxRate, setNewFxRate] = useState("");
  const rate = state.fx.AUD ?? 900;
  const [audAmount, setAudAmount] = useState("100");

  const summary = useMemo(() => summarizeBudget(state), [state]);
  const currencies = useMemo(() => [...new Set([...Object.keys(state.fx), "KRW", ...Object.keys(DEFAULT_FX)])], [state.fx]);
  const selectableCurrencies = useMemo(() => {
    const used = Object.keys(state.fx);
    const extra = [form.currency, ...FX_CURRENCIES.filter((c) => !used.includes(c))];
    return [...new Set(["KRW", ...used, ...extra])];
  }, [state.fx, form.currency]);

  if (!state.fx[form.currency] && form.currency !== "KRW") {
    // 아직 환율이 없는 통화를 고르면 기본 참고 환율을 쓰도록 안내만 한다
  }

  const byPayerRows = Object.entries(summary.byPayer);
  const settlements = settle(summary.byPayer);
  const catName = (id: string) => state.budget.find((b) => b.id === id)?.name ?? "기타";
  const dayLabel = (id: string | null) => (id ? state.days.find((d) => d.id === id)?.no ?? null : null);

  const addFx = () => {
    const cur = newFxCur.toUpperCase();
    const r = Number(newFxRate) || DEFAULT_FX[cur] || 0;
    if (!cur || r <= 0) return;
    update((d) => {
      d.fx[cur] = r;
    });
    setNewFxRate("");
  };

  return (
    <div className="space-y-4">
      {/* 요약 */}
      <div className="card p-4 md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs" style={{ color: "var(--muted)" }}>계획 예산</p>
            <p className="font-serif text-3xl font-extrabold">{formatManwon(summary.planKrw)}</p>
          </div>
          <div>
            <p className="text-xs" style={{ color: "var(--muted)" }}>지금까지 지출</p>
            <p className={`font-serif text-3xl font-extrabold ${summary.spentKrw > summary.planKrw ? "text-red-700" : ""}`}>{formatKrw(summary.spentKrw)}</p>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              결제 완료 {formatKrw(summary.paidKrw)} · 미결제 {formatKrw(summary.unpaidKrw)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs" style={{ color: "var(--muted)" }}>남은 예산</p>
            <p className="font-serif text-3xl font-extrabold">{formatKrw(summary.remainingKrw)}</p>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              {summary.travelers}인 기준 1인당 · 계획 {formatKrw(summary.planPerPersonKrw)} / 지출 {formatKrw(summary.spentPerPersonKrw)}
            </p>
          </div>
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--line)]" role="progressbar" aria-label="예산 사용률" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.planKrw ? Math.min(100, Math.round((summary.spentKrw / summary.planKrw) * 100)) : 0}>
          <div
            className={`h-full rounded-full ${summary.spentKrw > summary.planKrw ? "bg-red-600" : "bg-[var(--teal)]"}`}
            style={{ width: `${summary.planKrw ? Math.min(100, Math.round((summary.spentKrw / summary.planKrw) * 100)) : 0}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs" style={{ color: "var(--muted)" }}>
          <span>{summary.planKrw ? Math.round((summary.spentKrw / summary.planKrw) * 100) : 0}% 사용 · 환율은 기록 시점 환율로 원화 환산</span>
          <label className="flex items-center gap-1.5 text-[var(--ink)]">
            <span className="font-bold">나눠 낼 인원 (N빵)</span>
            <input
              className="input w-16 text-right"
              type="number"
              min={1}
              max={50}
              value={summary.travelers}
              aria-label="N빵 인원"
              onChange={(e) =>
                update((d) => {
                  d.trip.travelers = Math.max(1, Math.min(50, Math.floor(Number(e.target.value) || 1)));
                })
              }
            />
            명
          </label>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        {/* 카테고리 */}
        <section className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="label">카테고리별 계획 · 지출</h3>
            <form
              className="flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                const name = newCat.trim();
                if (!name) return;
                update((d) => {
                  d.budget.push({ id: `g-${Date.now().toString(36)}`, name, planKrw: 0, note: "", color: "#0f6b73" });
                });
                setNewCat("");
              }}
            >
              <input className="input w-32 py-1 text-sm" placeholder="새 카테고리" value={newCat} onChange={(e) => setNewCat(e.target.value)} aria-label="새 카테고리 이름" />
              <button type="submit" className="btn-ghost px-3.5 text-[13px]">+ 추가</button>
            </form>
          </div>
          <ul className="mt-3 space-y-3">
            {state.budget.map((g, i) => {
              const spent = summary.byCategory[g.id]?.spentKrw ?? 0;
              const over = spent > g.planKrw && g.planKrw > 0;
              const w = g.planKrw ? Math.min(100, Math.round((spent / g.planKrw) * 100)) : spent > 0 ? 100 : 0;
              return (
                <li key={g.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <input className="input w-32 font-bold" value={g.name} aria-label={`${g.name} 카테고리 이름`} onChange={(e) => update((d) => { d.budget[i].name = e.target.value; })} />
                    <label className="flex items-center gap-1 text-sm">
                      <input
                        className="input w-20 text-right"
                        type="number"
                        min={0}
                        value={g.planKrw / 10000}
                        aria-label={`${g.name} 계획 (만원)`}
                        onChange={(e) => update((d) => { d.budget[i].planKrw = Math.round((Number(e.target.value) || 0) * 10000); })}
                      />
                      만원
                    </label>
                    <span className={`ml-auto text-sm font-bold ${over ? "text-red-700" : ""}`}>
                      {formatKrw(spent)} <span className="font-normal" style={{ color: "var(--muted)" }}>/ {formatManwon(g.planKrw)}</span>
                    </span>
                    {state.budget.length > 1 ? (
                      <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline" onClick={() => { if (window.confirm(`“${g.name}” 카테고리를 삭제할까요?`)) update((d) => { d.budget.splice(i, 1); }); }} aria-label={`${g.name} 카테고리 삭제`}>
                        삭제
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[var(--line)]">
                    <div className={`h-full rounded-full ${over ? "bg-red-600" : ""}`} style={{ width: `${w}%`, background: over ? undefined : g.color }} />
                  </div>
                  <input className="input mt-1 text-sm" value={g.note} aria-label={`${g.name} 카테고리 메모`} placeholder="메모" onChange={(e) => update((d) => { d.budget[i].note = e.target.value; })} />
                </li>
              );
            })}
          </ul>

          <h3 className="label mt-5">일자별 지출</h3>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {state.days
              .slice()
              .sort((a, b) => a.no - b.no)
              .map((d) => (
                <li key={d.id} className="flex items-center justify-between rounded-lg border border-[var(--line)] px-2.5 py-1.5">
                  <span className="text-xs font-bold">{d.no}일차 <span className="font-normal" style={{ color: "var(--muted)" }}>{d.date.slice(5)}</span></span>
                  <b className={summary.byDay[d.id] ? "" : "font-normal"} style={summary.byDay[d.id] ? undefined : { color: "var(--muted)" }}>{summary.byDay[d.id] ? formatKrw(summary.byDay[d.id]) : "–"}</b>
                </li>
              ))}
            {summary.byDay.none ? (
              <li className="flex items-center justify-between rounded-lg border border-dashed border-[var(--line)] px-2.5 py-1.5">
                <span className="text-xs font-bold">일정 외</span>
                <b>{formatKrw(summary.byDay.none)}</b>
              </li>
            ) : null}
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
              if (!form.name.trim() || !Number.isFinite(amount) || amount <= 0) {
                setFormErr("지출 이름과 0보다 큰 금액을 입력해 주세요.");
                (form.name.trim() ? amountRef : nameRef).current?.focus();
                return;
              }
              setFormErr("");
              update((d) => {
                // 환율을 아직 안 넣은 외화라면 기본 참고 환율을 자동으로 등록해 원화 환산이 1원이 되지 않게 한다
                if (form.currency !== "KRW" && !d.fx[form.currency]) d.fx[form.currency] = DEFAULT_FX[form.currency] ?? 1000;
                d.expenses.push({
                  id: `e-${Date.now().toString(36)}`,
                  dayId: form.dayId || null,
                  name: form.name.trim(),
                  amount,
                  currency: form.currency,
                  categoryId: form.categoryId || d.budget[0]?.id || "",
                  payer: form.payer.trim() || "본인",
                  spentOn: form.spentOn,
                  paid: form.paid,
                });
              });
              setForm({ ...form, name: "", amount: "" });
              nameRef.current?.focus();
            }}
          >
            <label className="col-span-2 text-xs">
              <span className="label">지출 이름</span>
              <input ref={nameRef} className="input mt-1" placeholder="예: 저녁 식사" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={Boolean(formErr && !form.name.trim())} aria-describedby={formErr ? "expense-form-error" : undefined} />
            </label>
            <label className="text-xs">
              <span className="label">금액</span>
              <input ref={amountRef} className="input mt-1" placeholder="금액" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} aria-invalid={Boolean(formErr && !(Number(form.amount) > 0))} aria-describedby={formErr ? "expense-form-error" : undefined} />
            </label>
            <label className="text-xs">
              <span className="label">통화</span>
              <select className="input mt-1" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                {selectableCurrencies.map((cur) => (
                  <option key={cur} value={cur}>{cur}</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="label">카테고리</span>
              <select className="input mt-1" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                {state.budget.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="label">결제자</span>
              <input className="input mt-1" value={form.payer} placeholder="결제자" list="payer-list" onChange={(e) => setForm({ ...form, payer: e.target.value })} />
            </label>
            <datalist id="payer-list">
              {[...new Set([...byPayerRows.map(([p]) => p), "본인", "동행"])].map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <label className="text-xs">
              <span className="label">날짜 (선택)</span>
              <input className="input mt-1" type="date" value={form.spentOn} onChange={(e) => setForm({ ...form, spentOn: e.target.value })} />
            </label>
            <label className="text-xs">
              <span className="label">일차</span>
              <select className="input mt-1" value={form.dayId} onChange={(e) => setForm({ ...form, dayId: e.target.value })}>
                <option value="">일정 외</option>
                {state.days.map((d) => (
                  <option key={d.id} value={d.id}>{d.no}일차 {d.date.slice(5)}</option>
                ))}
              </select>
            </label>
            <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.checked })} />
              이미 결제했어요 (체크 해제하면 미결제로 기록)
            </label>
            {formErr ? <p id="expense-form-error" className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{formErr}</p> : null}
            <button type="submit" className="btn-primary col-span-2">지출 추가</button>
          </form>

          <h3 className="label mt-4">지출 내역 {state.expenses.length}건 · 결제 완료 {summary.paidCount} / 미결제 {summary.unpaidCount}</h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {state.expenses.map((e, i) => {
              const paid = isPaid(e);
              return (
                <li key={e.id} className="rounded-lg border border-[var(--line)] px-2.5 py-1.5" data-testid="expense-row">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <button
                      type="button"
                      onClick={() => update((d) => { d.expenses[i].paid = !paid; })}
                      aria-pressed={paid}
                      className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-xs font-bold ${paid ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}
                      title="누르면 결제 여부를 바꿔요"
                      aria-label={`${e.name} ${paid ? "결제완료, 누르면 미결제로" : "미결제, 누르면 결제완료로"}`}
                    >
                      {paid ? "✓ 결제완료" : "○ 미결제"}
                    </button>
                    <span className="font-bold">{e.name}</span>
                    <span>
                      {e.currency === "KRW" ? formatKrw(e.amount) : formatMoney(e.amount, e.currency)}
                      {e.currency !== "KRW" ? <span style={{ color: "var(--muted)" }}> ≈ {formatKrw(expenseKrw(e.amount, e.currency, state.fx))}</span> : null}
                    </span>
                    <button type="button" className="ml-auto inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline" onClick={() => { if (window.confirm("이 지출을 삭제할까요?")) update((d) => { d.expenses.splice(i, 1); }); }}>삭제</button>
                  </div>
                  <div className="text-xs" style={{ color: "var(--muted)" }}>
                    {catName(e.categoryId)} · {e.payer}
                    {dayLabel(e.dayId) ? ` · ${dayLabel(e.dayId)}일차` : ""}
                    {e.spentOn ? ` · ${e.spentOn}` : ""}
                  </div>
                </li>
              );
            })}
            {state.expenses.length === 0 ? <li className="rounded-xl border border-dashed border-[var(--line)] px-3 py-4 text-sm" style={{ color: "var(--muted)" }}>아직 기록한 지출이 없어요. 위에서 이름과 금액을 넣고 추가해 보세요.</li> : null}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 결제자별 정산 + N빵 */}
        <section className="card p-4">
          <h3 className="label">사람별 결제 · 더치페이 정산</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {byPayerRows.map(([p, v]) => (
              <li key={p} className="flex justify-between">
                <span>{p}</span>
                <b>{formatKrw(v)}</b>
              </li>
            ))}
            {byPayerRows.length === 0 ? <li className="text-xs" style={{ color: "var(--muted)" }}>지출을 추가하면 결제자별 합계가 나와요.</li> : null}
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
          <div className="mt-3 rounded-xl bg-[var(--paper)] p-3 text-sm">
            <p className="text-xs font-bold">N빵 ({summary.travelers}명 균등 분담)</p>
            <p className="mt-1">총 지출 <b>{formatKrw(summary.spentKrw)}</b> ÷ {summary.travelers} = <b>{formatKrw(summary.spentPerPersonKrw)}</b></p>
            <p className="text-xs" style={{ color: "var(--muted)" }}>계획 예산 1인당 {formatKrw(summary.planPerPersonKrw)} · 결제 완료분 1인당 {formatKrw(Math.round(summary.paidKrw / summary.travelers))}</p>
          </div>
        </section>

        {/* 환율 */}
        <section className="card p-4">
          <h3 className="label">환율 (1 외화 = ? 원)</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {Object.entries(state.fx).map(([cur, r]) => (
              <li key={cur} className="flex items-center gap-2">
                <span className="w-12 font-bold">{cur}</span>
                <input
                  className="input w-28 text-right"
                  type="number"
                  min={0.0001}
                  step="any"
                  value={r}
                  aria-label={`${cur} 환율`}
                  onChange={(e) => update((d) => { d.fx[cur] = Math.max(0.0001, Number(e.target.value) || 0.0001); })}
                />
                <span>원</span>
                <button type="button" className="ml-auto inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline" onClick={() => { if (window.confirm(`${cur} 환율을 뺄까요?`)) update((d) => { delete d.fx[cur]; }); }}>빼기</button>
              </li>
            ))}
            {Object.keys(state.fx).length === 0 ? <li className="text-xs" style={{ color: "var(--muted)" }}>등록된 외화가 없어요. 아래에서 추가하세요.</li> : null}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <select className="input w-24" value={newFxCur} onChange={(e) => setNewFxCur(e.target.value)} aria-label="추가할 통화">
              {FX_CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input className="input w-28 text-right" placeholder={`기본 ${DEFAULT_FX[newFxCur] ?? ""}`} inputMode="decimal" value={newFxRate} onChange={(e) => setNewFxRate(e.target.value)} aria-label="새 통화 환율" />
            <span>원</span>
            <button type="button" className="btn-ghost text-sm" onClick={addFx}>통화 추가</button>
          </div>

          {state.fx.AUD ? (
            <div className="mt-4 rounded-xl bg-[var(--paper)] p-3 text-sm">
              <p className="text-xs font-bold">빠른 환산 (AUD)</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input className="input w-28 text-right" inputMode="decimal" value={audAmount} onChange={(e) => setAudAmount(e.target.value)} aria-label="호주달러 금액" />
                <span>AUD ≈</span>
                <b>{formatKrw((Number(audAmount) || 0) * rate)}</b>
                <span className="text-xs" style={{ color: "var(--muted)" }}>({formatAud(Number(audAmount) || 0)}, 1 AUD = {rate}원)</span>
              </div>
            </div>
          ) : null}

          <label className="mt-4 block text-xs">
            <span className="label">예산 참고 메모</span>
            <textarea className="input mt-1 min-h-16" value={state.trip.budgetNote} onChange={(e) => update((d) => { d.trip.budgetNote = e.target.value; })} />
          </label>
        </section>
      </div>
    </div>
  );
}
