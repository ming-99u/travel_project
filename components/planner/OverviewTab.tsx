"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TripState } from "@/lib/types";
import TripMap, { type TripMapPin, type TripMapPath } from "@/components/TripMap";
import { classifyPlace, type GeoPlace } from "@/lib/geo";
import { summarizeBudget } from "@/lib/budget";
import ReferenceLinks from "@/components/ReferenceLinks";
import DayPicks from "@/components/planner/DayPicks";
import { formatKrw, formatManwon, shortDate } from "@/lib/format";

interface PendingPin {
  lat: number;
  lng: number;
  loading: boolean;
  name: string;
  address: string;
  category?: string;
}

interface Props {
  state: TripState;
  update: (mutator: (draft: TripState) => void) => void;
  postsCount?: number;
  onOpenTab?: (tab: "map" | "budget" | "prep" | "posts", anchor?: string) => void;
}

function todayKst(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function PinIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} width="15" height="15" fill="currentColor" aria-hidden="true">
      <path d="M12 2.2c-3.9 0-7 3.1-7 7 0 5.2 7 12.6 7 12.6s7-7.4 7-12.6c0-3.9-3.1-7-7-7Zm0 9.6a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4Z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="6.8" />
      <path d="m20 20-3.6-3.6" />
    </svg>
  );
}

/** 장소 종류 배지 — 숙소·식당·관광·카페·쇼핑·교통 … (V2-09) */
function CategoryBadge({ label, testId = "place-category-badge" }: { label: string; testId?: string }) {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-xs font-bold leading-none"
      style={{ background: "color-mix(in srgb, var(--teal) 13%, white)", color: "var(--teal)" }}
      data-testid={testId}
    >
      {label}
    </span>
  );
}

/**
 * 여행 지도 탭 (V3 키포인트)
 * 좌: 일차 선택 칩 + 선택 일차 일정 카드 / 우: 실시간 자동완성 검색 + 큰 지도 (지도 클릭 → 미니 팝오버)
 * 하단: 아주 얇은 요약 바
 */
export default function OverviewTab({ state, update, postsCount = 0, onOpenTab }: Props) {
  const days = useMemo(() => [...state.days].sort((a, b) => a.no - b.no), [state.days]);
  const [selectedDayId, setSelectedDayId] = useState<string>(() => {
    const today = todayKst();
    return (days.find((d) => d.date === today) ?? days[0])?.id ?? "";
  });
  const day = days.find((d) => d.id === selectedDayId) ?? days[0];
  const dayIdx = day ? state.days.findIndex((d) => d.id === day.id) : -1;

  // ── 지도 높이 (모바일은 낮게, 데스크톱은 크게) ──────────────────────
  const [mapHeight, setMapHeight] = useState(540);
  useEffect(() => {
    const apply = () => setMapHeight(window.innerWidth < 1024 ? 360 : 540);
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);

  // ── 일차별 숙소 1줄 뱃지 ────────────────────────────────────────────
  const stayByDay = useMemo(() => {
    const map: Record<string, string> = {};
    for (const d of days) {
      const hit = state.stays.find((s) => s.periodStart && s.periodEnd && s.periodStart <= d.date && d.date < s.periodEnd);
      const label = (hit ? hit.namePrivate || hit.area : "") || (d.stay || "").trim();
      if (label) map[d.id] = label;
    }
    return map;
  }, [days, state.stays]);

  // ── 장소 검색 (300ms 디바운스 · 실시간 자동완성) ────────────────────
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GeoPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [pending, setPending] = useState<PendingPin | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const toastTimer = useRef<number | null>(null);

  // 선택한 핀(일정 항목 또는 구간) — 클릭하면 지도 위 미니 상세 팝업을 보여 준다
  const popupItemIndex = useMemo(() => {
    if (!selectedPinId || !selectedPinId.startsWith("item-") || !day) return -1;
    const itemId = selectedPinId.slice("item-".length);
    return day.items.findIndex((it) => it.id === itemId);
  }, [selectedPinId, day]);
  const popupItem = popupItemIndex >= 0 && day ? day.items[popupItemIndex] : null;
  const popupSegment = useMemo(() => {
    if (!selectedPinId || !selectedPinId.startsWith("seg-")) return null;
    const segId = selectedPinId.slice("seg-".length);
    const idx = state.segments.findIndex((s) => s.id === segId);
    return idx >= 0 ? { seg: state.segments[idx], no: idx + 1 } : null;
  }, [selectedPinId, state.segments]);

  useEffect(() => {
    if (!selectedPinId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedPinId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedPinId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3500);
  }, []);

  const near = useMemo(() => {
    if (day) {
      const it = day.items.find((i) => typeof i.lat === "number" && typeof i.lng === "number");
      if (it) return { lat: it.lat as number, lng: it.lng as number };
    }
    const seg = state.segments.find((s) => typeof s.lat === "number" && typeof s.lng === "number");
    if (seg) return { lat: seg.lat as number, lng: seg.lng as number };
    return undefined;
  }, [day, state.segments]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setSearchMsg("");
      setSearching(false);
      setDropdownOpen(false);
      return;
    }
    setSearching(true);
    setSearchMsg("");
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: term, limit: "7" });
        if (near) params.set("near", `${near.lat.toFixed(4)},${near.lng.toFixed(4)}`);
        const res = await fetch(`/api/geo/search?${params.toString()}`, { signal: ctrl.signal });
        if (res.status === 429) {
          setSearchMsg("검색이 너무 잦아요. 잠시 후 다시 시도해 주세요.");
          setResults([]);
          setDropdownOpen(false);
          return;
        }
        const data = (await res.json()) as { ok: boolean; results?: GeoPlace[] };
        if (!data.ok) {
          setSearchMsg("장소 검색 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
          setResults([]);
          setDropdownOpen(false);
        } else if (!data.results || data.results.length === 0) {
          setSearchMsg(`“${term}” 검색 결과가 없어요. 다른 이름으로 찾아보세요.`);
          setResults([]);
          setDropdownOpen(false);
        } else {
          setResults(data.results);
          setSearchMsg("");
          setDropdownOpen(true);
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setSearchMsg("네트워크 오류로 검색하지 못했어요.");
          setResults([]);
          setDropdownOpen(false);
        }
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [q, near]);

  const addPlaceToDay = useCallback(
    (place: { name: string; address?: string; lat?: number | null; lng?: number | null; category?: string }, dayId: string) => {
      const target = state.days.find((d) => d.id === dayId) ?? state.days.find((d) => d.id === days[0]?.id);
      if (!target) return;
      update((d) => {
        const di = d.days.findIndex((x) => x.id === target.id);
        if (di < 0) return;
        const item: (typeof d.days)[number]["items"][number] = {
          id: `i-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          time: "",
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
          if (place.category) item.category = place.category;
        }
        d.days[di].items.push(item);
      });
      showToast(`${target.no}일차에 ‘${place.name}’ 추가했어요.`);
      setFocus({ lat: place.lat as number, lng: place.lng as number, zoom: 15, key: Date.now() });
    },
    [state.days, days, update, showToast],
  );

  const onPickResult = (place: GeoPlace) => {
    addPlaceToDay(place, selectedDayId);
    setResults([]);
    setDropdownOpen(false);
    setQ("");
  };

  const onMapClick = async (lat: number, lng: number) => {
    setSelectedPinId(null);
    setPending({ lat, lng, loading: true, name: "", address: "" });
    try {
      const res = await fetch(`/api/geo/reverse?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`);
      const data = (await res.json()) as { ok: boolean; place?: GeoPlace | null };
      const place = data.ok && data.place ? data.place : null;
      setPending({ lat, lng, loading: false, name: place?.name ?? "", address: place?.address ?? "", category: place?.category });
    } catch {
      setPending({ lat, lng, loading: false, name: "", address: "" });
    }
  };

  const confirmPending = () => {
    if (!pending) return;
    const name = pending.name.trim() || `지도에서 고른 곳`;
    addPlaceToDay({ name, address: pending.address, lat: pending.lat, lng: pending.lng, category: pending.category }, selectedDayId);
    setPending(null);
  };

  const removePopupItem = () => {
    if (!popupItem || !day) return;
    if (!window.confirm("이 일정을 삭제할까요?")) return;
    const label = popupItem.placeName || popupItem.text || "장소";
    update((d) => {
      const di = d.days.findIndex((x) => x.id === day.id);
      if (di < 0) return;
      const idx = d.days[di].items.findIndex((it) => it.id === popupItem.id);
      if (idx >= 0) d.days[di].items.splice(idx, 1);
    });
    setSelectedPinId(null);
    showToast(`${day.no}일차에서 ‘${label}’을(를) 뺐어요.`);
  };

  const updatePopupField = (field: "time" | "note", value: string) => {
    if (!popupItem || !day) return;
    const itemId = popupItem.id;
    update((d) => {
      const di = d.days.findIndex((x) => x.id === day.id);
      if (di < 0) return;
      const it = d.days[di].items.find((x) => x.id === itemId);
      if (it) it[field] = value;
    });
  };

  // ── 지도 핀 · 경로 ──────────────────────────────────────────────────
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

  const pins = useMemo(
    () => [...segPins, ...(pending ? [{ id: "pending", lat: pending.lat, lng: pending.lng, label: "+", color: "#0f6b73", tooltip: "추가할 위치", kind: "item" as const }] : []), ...dayItemPins],
    [segPins, dayItemPins, pending],
  );

  // ── 요약 숫자 (state에서 바로 계산 → 추가 즉시 반영) ────────────────
  const budget = useMemo(() => summarizeBudget(state), [state]);
  const totalItems = state.days.reduce((a, d) => a + d.items.length, 0);
  const checkTotal = state.checklists.reduce((a, g) => a + g.items.length, 0);
  const checkDone = state.checklists.reduce((a, g) => a + g.items.filter((i) => i.done).length, 0);

  if (!day) {
    return (
      <p className="card p-6 text-sm" style={{ color: "var(--muted)" }}>
        일정이 없어요. 날짜를 가진 여행을 먼저 만들어 주세요.
      </p>
    );
  }

  const addEmptyRow = () => {
    update((d) => {
      const di = d.days.findIndex((x) => x.id === day.id);
      if (di >= 0) d.days[di].items.push({ id: `i-${Date.now().toString(36)}`, time: "", text: "", note: "", publicNote: "", done: false, isPublic: true });
    });
    // 새로 생긴 빈 줄로 바로 포커스 — 목록 아래에 생겨 못 보고 또 누르는 일을 막는다
    window.setTimeout(() => {
      const inputs = document.querySelectorAll<HTMLInputElement>('[data-testid="overview-item-name"]');
      const last = inputs[inputs.length - 1];
      last?.scrollIntoView({ block: "center" });
      last?.focus();
    }, 60);
  };

  const EditableDayTitle = (
    <input
      className="mt-0.5 w-full rounded-md bg-transparent font-serif text-xl font-extrabold leading-tight outline-none focus:bg-[var(--paper)]"
      value={day.title}
      placeholder={`${day.no}일차`}
      aria-label="일차 제목"
      onChange={(e) =>
        update((d) => {
          if (dayIdx >= 0) d.days[dayIdx].title = e.target.value;
        })
      }
    />
  );

  return (
    <div className="space-y-4" data-testid="overview-tab">
      {/* 일차 선택 칩 (한 줄 가로 스크롤 · 각 일차 옆에 숙소 1줄 뱃지) */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="일차 선택"
        onKeyDown={(e) => {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          const idx = days.findIndex((d) => d.id === day.id);
          const next = days[(idx + (e.key === "ArrowRight" ? 1 : -1) + days.length) % days.length];
          if (!next) return;
          e.preventDefault();
          setSelectedDayId(next.id);
          setPending(null);
          setSelectedPinId(null);
          window.setTimeout(() => document.querySelector<HTMLButtonElement>(`[data-testid="overview-day-${next.no}"]`)?.focus(), 30);
        }}>
        {days.map((d) => {
          const active = d.id === day.id;
          const stay = stayByDay[d.id];
          return (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => {
                setSelectedDayId(d.id);
                setPending(null);
                setSelectedPinId(null);
              }}
              data-testid={`overview-day-${d.no}`}
              className={`min-w-[96px] shrink-0 rounded-2xl border px-3 py-2 text-left transition ${
                active ? "border-[var(--ink)] bg-[var(--ink)] text-white shadow-sm" : "border-[var(--line)] bg-white text-[var(--ink)] hover:bg-[var(--paper)]"
              }`}
            >
              <span className="flex items-baseline gap-1.5">
                <b className="text-sm">{d.no}일차</b>
                <span className={`text-xs ${active ? "text-white/70" : ""}`} style={active ? undefined : { color: "var(--muted)" }}>
                  {shortDate(d.date)}
                </span>
              </span>
              <span className={`mt-0.5 flex items-center gap-1 text-xs ${active ? "text-white/80" : ""}`} style={active ? undefined : { color: "var(--muted)" }}>
                <span className="truncate">{stay ? `숙소 · ${stay}` : d.title || `${d.no}일차`}</span>
              </span>
            </button>
          );
        })}
      </div>

      {toast ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-emerald-50 px-3 py-1 text-sm text-emerald-900" role="status" data-testid="overview-toast">
          <span>{toast}</span>
          <button type="button" className="inline-flex min-h-11 items-center font-bold underline"
            onClick={() => {
              const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              document.getElementById("overview-day-editor")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
            }}>일정 보기</button>
        </p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,370px)_minmax(0,1fr)]">
        {/* 좌측: 선택 일차 일정 카드 */}
        <aside className="order-2 lg:order-1">
          <div className="card scroll-mt-20 p-4" id="overview-day-editor" data-testid="overview-day-editor">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 grow">
                <p className="text-xs font-bold" style={{ color: "var(--coral)" }}>
                  {day.no}일차 · {shortDate(day.date)}
                </p>
                {EditableDayTitle}
              </div>
              <button type="button" className="btn-ghost shrink-0 px-4 text-[13px]" onClick={addEmptyRow} data-testid="overview-add-item">
                + 일정
              </button>
            </div>

            <ul className="mt-3 space-y-2">
              {day.items.map((it, ii) => {
                const hasPin = typeof it.lat === "number" && typeof it.lng === "number";
                return (
                  <li key={it.id} className="rounded-xl border border-[var(--line)] bg-white px-2.5 py-2" data-testid="overview-item">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        className="h-6 w-6 shrink-0"
                        checked={it.done}
                        aria-label={`${it.text || "일정"} 완료`}
                        onChange={(e) =>
                          update((d) => {
                            if (dayIdx >= 0) d.days[dayIdx].items[ii].done = e.target.checked;
                          })
                        }
                      />
                      <input
                        className="input w-[88px] shrink-0 px-1.5 py-1 text-sm"
                        value={it.time}
                        placeholder="시간"
                        aria-label="일정 시간"
                        onChange={(e) =>
                          update((d) => {
                            if (dayIdx >= 0) d.days[dayIdx].items[ii].time = e.target.value;
                          })
                        }
                      />
                      <input
                        className={`input min-w-0 grow basis-0 py-1 text-sm font-bold ${it.done ? "line-through opacity-60" : ""}`}
                        value={it.text}
                        placeholder="일정 이름"
                        aria-label="일정 내용"
                        data-testid="overview-item-name"
                        onChange={(e) =>
                          update((d) => {
                            if (dayIdx >= 0) d.days[dayIdx].items[ii].text = e.target.value;
                          })
                        }
                      />
                      {hasPin ? (
                        <span className="shrink-0" style={{ color: "var(--coral)" }} title={it.address || "지도에 표시된 장소"} aria-label="지도에 표시된 장소" data-testid="overview-item-pin">
                          <PinIcon />
                        </span>
                      ) : null}
                      <button
                        type="button"
                        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-sm hover:bg-red-50 hover:text-red-700"
                        style={{ color: "var(--muted)" }}
                        aria-label={`${it.text || "일정"} 삭제`}
                        onClick={() => {
                          if (!window.confirm("이 일정을 삭제할까요?")) return;
                          update((d) => {
                            if (dayIdx >= 0) d.days[dayIdx].items.splice(ii, 1);
                          });
                        }}
                      >
                        ✕
                      </button>
                    </div>
                    <input
                      className="mt-1 min-h-11 w-full rounded-md bg-transparent px-1 py-1 text-sm outline-none placeholder:text-[var(--muted)]/70 focus:bg-[var(--paper)]"
                      value={it.note}
                      placeholder="한 줄 메모 (나만 보기)"
                      aria-label="일정 메모"
                      onChange={(e) =>
                        update((d) => {
                          if (dayIdx >= 0) d.days[dayIdx].items[ii].note = e.target.value;
                        })
                      }
                    />
                  </li>
                );
              })}
              {day.items.length === 0 ? (
                <li className="rounded-xl border border-dashed border-[var(--line)] px-3 py-4 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                  아직 일정이 없어요. 장소 검색에서 찾아 클릭하면 이 일차에 바로 추가돼요.
                  <button type="button" className="btn-ghost mt-3 flex w-full text-sm" onClick={addEmptyRow} data-testid="overview-empty-add">
                    + 일정 직접 추가하기
                  </button>
                </li>
              ) : null}
            </ul>
            <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
              일정 이름·시간·메모는 여기서 바로 고치고, 바꾸면 자동으로 저장돼요.
            </p>
            <DayPicks state={state} day={day} update={update} />
          </div>
        </aside>

        {/* 우측: 실시간 자동완성 검색 + 큰 지도 + 지도 클릭 미니 팝오버 */}
        <section className="order-1 space-y-3 lg:order-2">
          <div className="relative z-30">
            <div className="card flex items-center gap-2 px-3 py-1.5">
              <span style={{ color: "var(--muted)" }}>
                <SearchIcon />
              </span>
              <input
                className="min-w-0 grow bg-transparent py-2 text-base outline-none placeholder:text-[var(--muted)]/80"
                placeholder="장소 검색 (예: 멜버른 스카이덱, 성수동, 에펠탑)"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onFocus={() => {
                  if (results.length > 0) setDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setDropdownOpen(false);
                  else if (e.key === "Enter" && dropdownOpen && results.length > 0) {
                    e.preventDefault();
                    onPickResult(results[0]);
                  }
                }}
                aria-label="장소 검색"
                aria-expanded={dropdownOpen && results.length > 0}
                aria-controls="place-search-results"
                autoComplete="off"
                spellCheck={false}
                data-testid="place-search-input"
              />
              {searching ? (
                <span className="shrink-0 pr-1 text-xs" style={{ color: "var(--muted)" }}>
                  찾는 중…
                </span>
              ) : q ? (
                <button
                  type="button"
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-2 py-1 text-sm hover:bg-[var(--paper)]"
                  style={{ color: "var(--muted)" }}
                  aria-label="검색어 지우기"
                  onClick={() => {
                    setQ("");
                    setResults([]);
                    setDropdownOpen(false);
                  }}
                >
                  ✕
                </button>
              ) : null}
            </div>

            {dropdownOpen && results.length > 0 ? (
              <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-[var(--line)] bg-white shadow-xl" id="place-search-results" data-testid="place-search-results">
                <p className="px-3 pt-2 text-xs" style={{ color: "var(--muted)" }}>
                  클릭하거나 Enter를 누르면 <b style={{ color: "var(--ink)" }}>{day.no}일차</b>에 바로 추가돼요
                </p>
                <ul className="max-h-72 overflow-y-auto py-1">
                  {results.map((r) => {
                    const cat = classifyPlace(r);
                    return (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => onPickResult(r)}
                          className="flex min-h-11 w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-[var(--paper)]"
                          data-testid="place-result"
                          data-category={cat.key}
                        >
                          <span className="mt-0.5 shrink-0" style={{ color: "var(--coral)" }}>
                            <PinIcon />
                          </span>
                          <span className="min-w-0 grow">
                            <span className="flex items-center gap-1.5">
                              <b className="min-w-0 truncate text-sm">{r.name}</b>
                              <CategoryBadge label={cat.label} />
                            </span>
                            <span className="block truncate text-xs" style={{ color: "var(--muted)" }}>
                              {r.address}
                            </span>
                          </span>
                          <span className="shrink-0 pt-0.5 text-xs font-bold" style={{ color: "var(--teal)" }}>
                            + 추가
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="border-t border-[var(--line)] px-3 py-2.5">
                  <ReferenceLinks place={q.trim()} showTitle={false} />
                </div>
              </div>
            ) : null}

            {searchMsg ? (
              <p className="mt-1.5 px-1 text-xs text-amber-800" role="status" data-testid="place-search-message">
                {searchMsg}
              </p>
            ) : null}
          </div>

          <div className="relative">
            <TripMap
              pins={pins}
              paths={paths}
              height={mapHeight}
              onMapClick={onMapClick}
              onPinClick={(pinId) => {
                setPending(null);
                setSelectedPinId(pinId);
              }}
              focus={focus}
              ariaLabel="여행 지도"
            />

            {/* 핀 클릭 미니 상세 팝업 — 이름·카테고리·시간/메모 수정·일정에서 빼기 */}
            {!pending && (popupItem || popupSegment) ? (
              <div
                className="absolute bottom-3 left-1/2 z-[800] w-[min(92%,340px)] -translate-x-1/2 rounded-2xl border border-[var(--line)] bg-white p-3 shadow-xl"
                data-testid="pin-detail-popup"
              >
                {popupItem && day ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <CategoryBadge label={classifyPlace({ category: popupItem.category }).label} testId="pin-popup-category" />
                      <span className="text-xs font-bold" style={{ color: "var(--muted)" }}>
                        {day.no}일차 일정
                      </span>
                      <button
                        type="button"
                        className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm hover:bg-[var(--paper)]"
                        style={{ color: "var(--muted)" }}
                        aria-label="상세 팝업 닫기"
                        onClick={() => setSelectedPinId(null)}
                        data-testid="pin-popup-close"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="mt-1 truncate text-sm font-extrabold" data-testid="pin-popup-name">
                      {popupItem.placeName || popupItem.text || "이름 없는 장소"}
                    </p>
                    {popupItem.address ? (
                      <p className="truncate text-xs" style={{ color: "var(--muted)" }} title={popupItem.address}>
                        {popupItem.address}
                      </p>
                    ) : null}
                    <div className="mt-2 flex items-center gap-1.5">
                      <label className="shrink-0 text-xs font-bold" style={{ color: "var(--muted)" }} htmlFor="pin-popup-time-input">
                        시간
                      </label>
                      <input
                        id="pin-popup-time-input"
                        className="input w-[96px] px-2 py-1 text-sm"
                        value={popupItem.time}
                        placeholder="예: 14:30"
                        aria-label="핀 시간 수정"
                        onChange={(e) => updatePopupField("time", e.target.value)}
                        data-testid="pin-popup-time"
                      />
                    </div>
                    <input
                      className="input mt-1.5 w-full px-2 py-1 text-sm"
                      value={popupItem.note}
                      placeholder="한 줄 메모 (나만 보기)"
                      aria-label="핀 메모 수정"
                      onChange={(e) => updatePopupField("note", e.target.value)}
                      data-testid="pin-popup-note"
                    />
                    <ReferenceLinks
                      place={popupItem.placeName || popupItem.text}
                      context={day.title}
                      className="mt-2"
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        className="min-h-11 flex-1 rounded-lg bg-red-50 px-3 py-1.5 text-sm font-bold text-red-800 hover:bg-red-100"
                        onClick={removePopupItem}
                        data-testid="pin-popup-remove"
                      >
                        일정에서 빼기
                      </button>
                      <button type="button" className="btn-ghost px-4 text-[13px]" onClick={() => setSelectedPinId(null)}>
                        닫기
                      </button>
                    </div>
                  </>
                ) : popupSegment ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <CategoryBadge label="구간" testId="pin-popup-category" />
                      <span className="text-xs font-bold" style={{ color: "var(--muted)" }}>
                        동선 구간 {popupSegment.no}
                      </span>
                      <button
                        type="button"
                        className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm hover:bg-[var(--paper)]"
                        style={{ color: "var(--muted)" }}
                        aria-label="상세 팝업 닫기"
                        onClick={() => setSelectedPinId(null)}
                        data-testid="pin-popup-close"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="mt-1 truncate text-sm font-extrabold" data-testid="pin-popup-name">
                      {popupSegment.seg.title || `${popupSegment.no}번 구간`}
                    </p>
                    {popupSegment.seg.region || popupSegment.seg.daysLabel ? (
                      <p className="truncate text-xs" style={{ color: "var(--muted)" }}>
                        {[popupSegment.seg.region, popupSegment.seg.daysLabel].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                    <ReferenceLinks place={popupSegment.seg.title} context={popupSegment.seg.region} className="mt-2" />
                  </>
                ) : null}
              </div>
            ) : null}

            {/* 지도 클릭 미니 팝오버 */}
            {pending ? (
              <div
                className="absolute bottom-3 left-1/2 z-[800] w-[min(92%,340px)] -translate-x-1/2 rounded-2xl border border-[var(--line)] bg-white p-3 shadow-xl"
                data-testid="map-click-panel"
              >
                {pending.loading ? (
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    이 위치가 어디인지 찾는 중…
                  </p>
                ) : (
                  <>
                    <p className="text-xs font-bold" style={{ color: "var(--muted)" }}>
                      지도에서 고른 위치
                    </p>
                    <input
                      className="input mt-1"
                      value={pending.name}
                      placeholder="장소 이름"
                      aria-label="지도 클릭 장소 이름"
                      onChange={(e) => setPending({ ...pending, name: e.target.value })}
                    />
                    {pending.address ? (
                      <p className="mt-1 truncate text-xs" style={{ color: "var(--muted)" }}>
                        {pending.address}
                      </p>
                    ) : null}
                    <div className="mt-2 flex items-center gap-2">
                      <button type="button" className="btn-primary flex-1 text-sm" onClick={confirmPending} data-testid="map-click-add">
                        {day.no}일차에 일정 추가
                      </button>
                      <button type="button" className="btn-ghost px-4 text-[13px]" onClick={() => setPending(null)}>
                        닫기
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </div>

          <p className="text-xs" style={{ color: "var(--muted)" }}>
            번호 핀: 진한 색 구간 · 선택한 일차 일정(코랄) · 핀을 누르면 상세 팝업, 지도를 클릭하면 그 자리를 이 일차에 추가할 수 있어요 · 지도 © OpenStreetMap
          </p>
        </section>
      </div>

      {/* 하단 아주 얇은 요약 바 — 숫자 클릭 시 해당 탭으로 이동 */}
      <section className="card sticky bottom-20 z-20 md:bottom-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 bg-[var(--card)]/95 px-4 py-2.5 text-xs shadow-sm backdrop-blur" aria-label="여행 요약" data-testid="overview-summary-bar">
        <button type="button" className="flex min-h-11 items-center gap-1.5 hover:underline" onClick={() => onOpenTab?.("budget")} data-testid="summary-budget">
          <span style={{ color: "var(--muted)" }}>예산 · 지출</span>
          <b>{formatManwon(budget.planKrw)}</b>
          <span style={{ color: "var(--muted)" }}>/</span>
          <b className={budget.spentKrw > budget.planKrw ? "text-red-700" : ""}>{formatKrw(budget.spentKrw)}</b>
        </button>
        <button type="button" className="flex min-h-11 items-center gap-1.5 hover:underline" onClick={() => onOpenTab?.("map")} data-testid="summary-items">
          <span style={{ color: "var(--muted)" }}>일정</span>
          <b>{totalItems}개</b>
        </button>
        <button type="button" className="flex min-h-11 items-center gap-1.5 hover:underline" onClick={() => onOpenTab?.("prep", "prep-checks")} data-testid="summary-checks">
          <span style={{ color: "var(--muted)" }}>체크리스트</span>
          <b>
            {checkDone}/{checkTotal}
          </b>
        </button>
        <button type="button" className="flex min-h-11 items-center gap-1.5 hover:underline" onClick={() => onOpenTab?.("posts")} data-testid="summary-posts">
          <span style={{ color: "var(--muted)" }}>여행기</span>
          <b>{postsCount}개</b>
        </button>
      </section>
    </div>
  );
}
