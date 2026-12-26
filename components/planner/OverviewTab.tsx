"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { TabProps } from "@/components/planner/types";
import TripMap, { type TripMapPin, type TripMapPath } from "@/components/TripMap";
import type { GeoPlace } from "@/lib/geo";
import { summarizeBudget, formatMoney } from "@/lib/budget";
import { formatKrw, formatManwon, shortDate, weekdayKo } from "@/lib/format";

interface PendingPin {
  lat: number;
  lng: number;
  loading: boolean;
  name: string;
  address: string;
}

function todayKst(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

export default function OverviewTab({ state, update }: TabProps) {
  const days = useMemo(() => [...state.days].sort((a, b) => a.no - b.no), [state.days]);
  const [selectedDayId, setSelectedDayId] = useState<string>(() => {
    const today = todayKst();
    return (days.find((d) => d.date === today) ?? days[0])?.id ?? "";
  });
  const day = days.find((d) => d.id === selectedDayId) ?? days[0];

  // ── 장소 검색 (서버 프록시 · Nominatim) ───────────────────────────────
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GeoPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState("");
  const [addTime, setAddTime] = useState("");
  const [toast, setToast] = useState("");
  const [pending, setPending] = useState<PendingPin | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3500);
  }, []);

  const near = useMemo(() => {
    const seg = state.segments.find((s) => typeof s.lat === "number" && typeof s.lng === "number");
    if (seg) return { lat: seg.lat as number, lng: seg.lng as number };
    const it = days.flatMap((d) => d.items).find((i) => typeof i.lat === "number" && typeof i.lng === "number");
    if (it) return { lat: it.lat as number, lng: it.lng as number };
    return undefined;
  }, [state.segments, days]);

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const term = q.trim();
    if (term.length < 2) {
      setSearchMsg("두 글자 이상 입력해 주세요.");
      return;
    }
    setSearching(true);
    setSearchMsg("");
    setResults([]);
    try {
      const params = new URLSearchParams({ q: term, limit: "6" });
      if (near) params.set("near", `${near.lat},${near.lng}`);
      const res = await fetch(`/api/geo/search?${params.toString()}`);
      const data = (await res.json()) as { ok: boolean; results?: GeoPlace[]; error?: string };
      if (res.status === 429) setSearchMsg("검색이 너무 잦아요. 잠시 후 다시 시도해 주세요.");
      else if (!data.ok) setSearchMsg("장소 검색 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
      else if (!data.results || data.results.length === 0) setSearchMsg("검색 결과가 없어요. 다른 이름으로 찾아보세요.");
      else setResults(data.results);
    } catch {
      setSearchMsg("네트워크 오류로 검색하지 못했어요.");
    } finally {
      setSearching(false);
    }
  };

  const addPlaceToDay = useCallback(
    (place: { name: string; address?: string; lat?: number | null; lng?: number | null }, dayId: string, time: string) => {
      const target = state.days.find((d) => d.id === dayId) ?? state.days.find((d) => d.id === days[0]?.id);
      if (!target) return;
      update((d) => {
        const di = d.days.findIndex((x) => x.id === target.id);
        if (di < 0) return;
        const item: (typeof d.days)[number]["items"][number] = {
          id: `i-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          time: time.trim(),
          text: place.name,
          note: "",
          publicNote: "",
          done: false,
          isPublic: true,
        };
        if (typeof place.lat === "number" && typeof place.lng === "number") {
          item.lat = place.lat;
          item.lng = place.lng;
          item.placeName = place.name;
          item.address = place.address || "";
        }
        d.days[di].items.push(item);
      });
      showToast(`${target.no}일차 일정에 “${place.name}”을(를) 추가했어요.`);
    },
    [state.days, days, update, showToast],
  );

  const onPickResult = (place: GeoPlace) => {
    addPlaceToDay(place, selectedDayId, addTime);
    setResults([]);
    setQ("");
  };

  const onMapClick = async (lat: number, lng: number) => {
    setPending({ lat, lng, loading: true, name: "", address: "" });
    try {
      const res = await fetch(`/api/geo/reverse?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`);
      const data = (await res.json()) as { ok: boolean; place?: GeoPlace | null };
      const place = data.ok && data.place ? data.place : null;
      setPending({ lat, lng, loading: false, name: place?.name ?? "", address: place?.address ?? "" });
    } catch {
      setPending({ lat, lng, loading: false, name: "", address: "" });
    }
  };

  const confirmPending = () => {
    if (!pending) return;
    const name = pending.name.trim() || `지도 핀 (${pending.lat.toFixed(4)}, ${pending.lng.toFixed(4)})`;
    addPlaceToDay({ name, address: pending.address, lat: pending.lat, lng: pending.lng }, selectedDayId, addTime);
    setPending(null);
  };

  // ── 지도 핀 · 경로 ────────────────────────────────────────────────────
  const segPins: TripMapPin[] = useMemo(
    () =>
      state.segments
        .map((s, i) => ({ s, no: i + 1 }))
        .filter((p) => typeof p.s.lat === "number" && typeof p.s.lng === "number")
        .map((p) => ({ id: `seg-${p.s.id}`, lat: p.s.lat as number, lng: p.s.lng as number, label: String(p.no), color: p.s.color || "#1f3a5f", tooltip: `${p.no}. ${p.s.title}`, kind: "segment" as const })),
    [state.segments],
  );

  const dayItemPins: TripMapPin[] = useMemo(() => {
    if (!day) return [];
    return day.items
      .map((it, i) => ({ it, no: i + 1 }))
      .filter((p) => typeof p.it.lat === "number" && typeof p.it.lng === "number")
      .map((p) => ({ id: `item-${p.it.id}`, lat: p.it.lat as number, lng: p.it.lng as number, label: String(p.no), color: "#e46a4f", tooltip: `${p.no}. ${p.it.placeName || p.it.text}`, kind: "item" as const }));
  }, [day]);

  const paths: TripMapPath[] = useMemo(() => {
    const pts = (day?.items ?? []).filter((it) => typeof it.lat === "number" && typeof it.lng === "number").map((it) => [it.lat as number, it.lng as number] as [number, number]);
    return pts.length >= 2 ? [{ points: pts, color: "#0f6b73" }] : [];
  }, [day]);

  const pins = useMemo(() => [...segPins, ...(pending ? [{ id: "pending", lat: pending.lat, lng: pending.lng, label: "+", color: "#0f6b73", tooltip: "추가할 위치", kind: "item" as const }] : []), ...dayItemPins], [segPins, dayItemPins, pending]);

  // ── 요약 숫자 ─────────────────────────────────────────────────────────
  const budget = useMemo(() => summarizeBudget(state), [state]);
  const totalItems = days.reduce((a, d) => a + d.items.length, 0);
  const checkTotal = state.checklists.reduce((a, g) => a + g.items.length, 0);
  const checkDone = state.checklists.reduce((a, g) => a + g.items.filter((i) => i.done).length, 0);
  const totalNights = state.stays.reduce((a, s) => a + (s.nights || 0), 0);
  const movingLabels = [...new Set(state.transfers.map((t) => t.durationLabel).filter(Boolean))];

  if (!day) return <p className="text-sm">일정이 없어요. [일정] 탭에서 날짜를 추가해 주세요.</p>;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* 좌측: 구간 · 일차 타임라인 */}
        <aside className="card flex max-h-[720px] flex-col overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <p className="text-xs font-extrabold tracking-[0.14em]" style={{ color: "var(--coral)" }}>
              ONE-PAGE ROUTE
            </p>
            <h3 className="mt-0.5 font-serif text-xl font-extrabold">한눈에 보는 여행 설계</h3>
            <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              {state.trip.startDate} ~ {state.trip.endDate} · {days.length}일 · 일정 {totalItems}개
            </p>
          </div>
          <div className="overflow-y-auto px-3 py-3">
            {state.segments.length > 0 ? (
              <>
                <p className="label mb-2">구간 · 숙소</p>
                <ol className="mb-4 space-y-2">
                  {state.segments.map((s, i) => (
                    <li key={s.id} className="flex items-start gap-2.5 rounded-xl border border-[var(--line)] px-2.5 py-2">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: s.color || "#1f3a5f" }}>
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold leading-tight">
                          {s.title} <span className="ml-1 text-xs font-bold" style={{ color: "var(--coral)" }}>{s.nights}박</span>
                        </p>
                        <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                          {s.daysLabel || (s.startDate ? `${shortDate(s.startDate)} ~ ${shortDate(s.endDate)}` : "")}
                          {s.region ? ` · ${s.region}` : ""}
                          {s.audience ? ` · ${s.audience}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            ) : null}

            <p className="label mb-2">날짜별 타임라인</p>
            <ol className="space-y-1.5">
              {days.map((d) => {
                const active = d.id === day.id;
                const withPin = d.items.filter((it) => typeof it.lat === "number").length;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedDayId(d.id)}
                      aria-pressed={active}
                      data-testid={`overview-day-${d.no}`}
                      className={`w-full rounded-xl border px-2.5 py-2 text-left transition ${active ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white hover:bg-[var(--paper)]"}`}
                    >
                      <span className="flex items-center gap-2">
                        <span className={`flex h-6 w-8 shrink-0 items-center justify-center rounded-md text-[11px] font-extrabold ${active ? "bg-white/20" : "bg-[var(--paper)]"}`}>D{d.no}</span>
                        <span className="text-xs opacity-80">{shortDate(d.date)} ({weekdayKo(d.date)})</span>
                        <span className="ml-auto text-[11px] opacity-75">
                          {d.items.length}개{withPin ? ` · 핀 ${withPin}` : ""}
                        </span>
                      </span>
                      <span className="mt-1 block truncate text-sm font-bold">{d.title || d.summary || `${d.no}일차`}</span>
                      {d.summary ? <span className={`mt-0.5 block truncate text-[11px] ${active ? "text-white/75" : ""}`} style={active ? undefined : { color: "var(--muted)" }}>{d.summary}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        {/* 우측: 검색 + 지도 + 선택 일차 편집 */}
        <section className="space-y-3">
          <div className="card p-3">
            <form onSubmit={runSearch} className="flex flex-wrap items-center gap-2">
              <input
                className="input min-w-0 grow basis-52"
                placeholder="장소 검색 (예: Melbourne Skydeck, Port Campbell)"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="장소 검색"
                data-testid="place-search-input"
              />
              <button type="submit" className="btn-primary text-sm" disabled={searching} data-testid="place-search-submit">
                {searching ? "검색 중…" : "지도에서 찾기"}
              </button>
              <label className="flex items-center gap-1 text-xs">
                <span style={{ color: "var(--muted)" }}>일차</span>
                <select className="input w-28" value={selectedDayId} onChange={(e) => setSelectedDayId(e.target.value)} aria-label="추가할 일차">
                  {days.map((d) => (
                    <option key={d.id} value={d.id}>
                      D{d.no} {d.date.slice(5)}
                    </option>
                  ))}
                </select>
              </label>
              <input className="input w-24" placeholder="시간" value={addTime} onChange={(e) => setAddTime(e.target.value)} aria-label="추가할 시간" data-testid="place-add-time" />
            </form>
            {searchMsg ? <p className="mt-2 text-xs text-amber-800" role="status">{searchMsg}</p> : null}
            {results.length > 0 ? (
              <ul className="mt-2 max-h-56 divide-y divide-[var(--line)] overflow-y-auto rounded-xl border border-[var(--line)]" data-testid="place-search-results">
                {results.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => onPickResult(r)} className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-[var(--paper)]" data-testid="place-result">
                      <span className="mt-0.5 text-[var(--coral)]" aria-hidden>＋</span>
                      <span className="min-w-0">
                        <b className="block truncate">{r.name}</b>
                        <span className="block truncate text-xs" style={{ color: "var(--muted)" }}>{r.address}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {pending ? (
              <div className="mt-2 rounded-xl border border-[var(--teal)] bg-[#f0f8f8] px-3 py-2 text-sm" data-testid="map-click-panel">
                <p className="text-xs font-bold" style={{ color: "var(--teal)" }}>
                  지도에서 찍은 위치 ({pending.lat.toFixed(4)}, {pending.lng.toFixed(4)})
                </p>
                {pending.loading ? (
                  <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>장소 이름을 찾는 중…</p>
                ) : (
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <input className="input min-w-0 grow basis-48" value={pending.name} placeholder="장소 이름" onChange={(e) => setPending({ ...pending, name: e.target.value })} aria-label="지도 클릭 장소 이름" />
                    <button type="button" className="btn-primary text-sm" onClick={confirmPending} data-testid="map-click-add">
                      {day.no}일차에 추가
                    </button>
                    <button type="button" className="btn-ghost text-xs" onClick={() => setPending(null)}>취소</button>
                  </div>
                )}
                {pending.address ? <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{pending.address}</p> : null}
              </div>
            ) : null}
            {toast ? (
              <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900" role="status" data-testid="overview-toast">{toast}</p>
            ) : null}
          </div>

          <TripMap pins={pins} paths={paths} height={430} onMapClick={onMapClick} ariaLabel="한눈에 보는 여행 동선 지도" />
          <p className="text-[11px]" style={{ color: "var(--muted)" }}>
            지도를 <b>클릭</b>하면 그 자리 장소를 찾아 선택한 일차에 추가할 수 있어요 · 번호 원은 구간(진한 색)과 선택 일차 일정(코랄) · 지도 배경 © OpenStreetMap
          </p>

          {/* 선택 일차 빠른 편집 */}
          <div className="card p-3" data-testid="overview-day-editor">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif text-lg font-extrabold">
                D{day.no} · {shortDate(day.date)} {day.title}
              </h4>
              <button
                type="button"
                className="btn-ghost text-xs"
                onClick={() =>
                  update((d) => {
                    const di = d.days.findIndex((x) => x.id === day.id);
                    if (di >= 0) d.days[di].items.push({ id: `i-${Date.now().toString(36)}`, time: "", text: "", note: "", publicNote: "", done: false, isPublic: true });
                  })
                }
              >
                + 일정 한 줄 추가
              </button>
            </div>
            <ul className="mt-2 space-y-1.5">
              {day.items.map((it, ii) => (
                <li key={it.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] px-2.5 py-1.5">
                  <input
                    type="checkbox"
                    checked={it.done}
                    aria-label="완료"
                    onChange={(e) =>
                      update((d) => {
                        const di = d.days.findIndex((x) => x.id === day.id);
                        if (di >= 0) d.days[di].items[ii].done = e.target.checked;
                      })
                    }
                  />
                  <input
                    className="input w-24 text-xs"
                    value={it.time}
                    placeholder="시간"
                    aria-label="일정 시간"
                    onChange={(e) =>
                      update((d) => {
                        const di = d.days.findIndex((x) => x.id === day.id);
                        if (di >= 0) d.days[di].items[ii].time = e.target.value;
                      })
                    }
                  />
                  <input
                    className={`input min-w-0 grow basis-40 text-sm ${it.done ? "line-through opacity-60" : ""}`}
                    value={it.text}
                    placeholder="일정 내용"
                    aria-label="일정 내용"
                    onChange={(e) =>
                      update((d) => {
                        const di = d.days.findIndex((x) => x.id === day.id);
                        if (di >= 0) d.days[di].items[ii].text = e.target.value;
                      })
                    }
                  />
                  {typeof it.lat === "number" ? (
                    <span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-[11px]" title={it.address || ""}>
                      핀 {it.lat.toFixed(3)}, {typeof it.lng === "number" ? it.lng.toFixed(3) : ""}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="text-xs text-red-700 underline"
                    onClick={() =>
                      update((d) => {
                        const di = d.days.findIndex((x) => x.id === day.id);
                        if (di >= 0) d.days[di].items.splice(ii, 1);
                      })
                    }
                  >
                    삭제
                  </button>
                </li>
              ))}
              {day.items.length === 0 ? <li className="text-xs" style={{ color: "var(--muted)" }}>아직 일정이 없어요. 위에서 장소를 검색하거나 지도를 클릭해 추가해 보세요.</li> : null}
            </ul>
          </div>
        </section>
      </div>

      {/* 하단 요약 바: 항공 · 이동 · 비용 · 숙박/일정 · 체크리스트 */}
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-5" aria-label="여행 전체 요약">
        <article className="card p-4">
          <p className="label">항공</p>
          {state.flights.length === 0 ? (
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>등록된 항공 요약이 없어요.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {state.flights.map((f) => (
                <li key={f.id} className="text-sm">
                  <p className="font-extrabold">{f.label} <span className="font-normal" style={{ color: "var(--muted)" }}>{f.airline} {f.flightNo}</span></p>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>{[f.dep, f.arr].filter(Boolean).join(" → ")}{f.routeNote ? ` · ${f.routeNote}` : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="card p-4">
          <p className="label">이동 · 교통</p>
          <p className="mt-1 font-serif text-2xl font-extrabold">{state.transfers.length}구간</p>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
            {state.transfers.map((t) => `${t.from}→${t.to} ${t.durationLabel || t.mode}`).join(" · ") || "이동 구간이 아직 없어요."}
          </p>
          {movingLabels.length ? <p className="mt-1 text-[11px]" style={{ color: "var(--muted)" }}>소요 {movingLabels.join(" / ")}</p> : null}
        </article>

        <article className="card p-4">
          <p className="label">비용 (계획 / 지출)</p>
          <p className="mt-1 font-serif text-2xl font-extrabold">{formatManwon(budget.planKrw)}</p>
          <p className={`text-sm font-bold ${budget.spentKrw > budget.planKrw ? "text-red-700" : ""}`}>지출 {formatKrw(budget.spentKrw)}</p>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            남은 예산 {formatKrw(budget.remainingKrw)} · {budget.travelers}인 기준 1인당 계획 {formatKrw(budget.planPerPersonKrw)} / 지출 {formatKrw(budget.spentPerPersonKrw)}
          </p>
          {budget.unpaidKrw > 0 ? <p className="mt-1 text-xs text-amber-800">미결제 {formatKrw(budget.unpaidKrw)} ({budget.unpaidCount}건)</p> : null}
        </article>

        <article className="card p-4">
          <p className="label">숙소 · 일정</p>
          <p className="mt-1 font-serif text-2xl font-extrabold">{state.stays.length}곳 · {totalNights}박</p>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>일정 {totalItems}개 / {days.length}일 · 구간 {state.segments.length}개</p>
          {state.parties.length ? <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>함께하는 기간: {state.parties.map((p) => `${p.name} ${p.start.slice(5)}~${p.end.slice(5)}`).join(", ")}</p> : null}
        </article>

        <article className="card p-4">
          <p className="label">체크리스트</p>
          <p className="mt-1 font-serif text-2xl font-extrabold">{checkDone} / {checkTotal}</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--line)]">
            <div className="h-full rounded-full bg-[var(--teal)]" style={{ width: `${checkTotal ? Math.round((checkDone / checkTotal) * 100) : 0}%` }} />
          </div>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{checkTotal ? Math.round((checkDone / checkTotal) * 100) : 0}% 완료</p>
        </article>
      </section>
    </div>
  );
}
