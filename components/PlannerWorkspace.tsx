"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BookingSecrets, TripState } from "@/lib/types";
import { DEMO_HUB_PATH, DEMO_TRIP_ID, getDemoTrip } from "@/lib/data/trip";
import { dday, longDate, tripNights } from "@/lib/format";
import DaysTab from "@/components/planner/DaysTab";
import StaysTab from "@/components/planner/StaysTab";
import BookingsTab from "@/components/planner/BookingsTab";
import ChecksTab from "@/components/planner/ChecksTab";
import BudgetTab from "@/components/planner/BudgetTab";
import MapTab from "@/components/planner/MapTab";
import PublishTab from "@/components/planner/PublishTab";

type TabKey = "days" | "stays" | "bookings" | "checks" | "budget" | "map" | "publish";

const TABS: { key: TabKey; label: string }[] = [
  { key: "days", label: "일정" },
  { key: "stays", label: "숙소" },
  { key: "bookings", label: "예약" },
  { key: "checks", label: "체크리스트" },
  { key: "budget", label: "예산/환율" },
  { key: "map", label: "동선지도" },
  { key: "publish", label: "발행/블로그" },
];

const EMPTY_SECRETS: BookingSecrets = {};

function storageKey(tripId: string) {
  return `travel-project:trip:${tripId}`;
}
function secretsKey(tripId: string) {
  return `travel-project:secrets:${tripId}`;
}

export default function PlannerWorkspace({ tripId }: { tripId: string }) {
  const [state, setState] = useState<TripState | null>(null);
  const [secrets, setSecretsState] = useState<BookingSecrets>(EMPTY_SECRETS);
  const [tab, setTab] = useState<TabKey>("days");
  const [hydrated, setHydrated] = useState(false);
  const [savedAt, setSavedAt] = useState<string>("");
  const [persist, setPersist] = useState<"local" | "d1" | "saving">("local");
  const [notFound, setNotFound] = useState(false);
  const firstSave = useRef(true);
  const saveTimer = useRef<number | null>(null);

  // ── 처음 불러오기 (localStorage → 데모 시드) ─────────────────
  useEffect(() => {
    let loaded: TripState | null = null;
    try {
      const raw = window.localStorage.getItem(storageKey(tripId));
      if (raw) loaded = JSON.parse(raw) as TripState;
      const sec = window.localStorage.getItem(secretsKey(tripId));
      if (sec) setSecretsState(JSON.parse(sec) as BookingSecrets);
    } catch {
      loaded = null;
    }
    if (!loaded && tripId === DEMO_TRIP_ID) loaded = getDemoTrip();
    if (!loaded) {
      setNotFound(true);
      setHydrated(true);
      return;
    }
    setState(loaded);
    setHydrated(true);
    const params = new URLSearchParams(window.location.search);
    const q = params.get("tab") as TabKey | null;
    if (q && TABS.some((t) => t.key === q)) setTab(q);
  }, [tripId]);

  const update = useCallback((mutator: (draft: TripState) => void) => {
    setState((prev) => {
      if (!prev) return prev;
      const draft = structuredClone(prev);
      mutator(draft);
      return draft;
    });
  }, []);

  // ── 자동 저장 (localStorage + D1 API 스텁) ────────────────────
  useEffect(() => {
    if (!hydrated || !state) return;
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      try {
        window.localStorage.setItem(storageKey(tripId), JSON.stringify(state));
        setSavedAt(new Date().toLocaleTimeString("ko-KR", { hour12: false }));
      } catch {
        /* 저장 공간이 꽉 찼을 때 무시 */
      }
      // D1 이 연결된 배포에서는 여기서 서버에 저장된다. 미연결이면 { persisted: false } 로 답한다.
      try {
        setPersist("saving");
        const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(state),
        });
        const data = (await res.json()) as { persisted?: boolean };
        setPersist(data.persisted ? "d1" : "local");
      } catch {
        setPersist("local");
      }
    }, 500);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state, hydrated, tripId]);

  const setSecrets = useCallback(
    (next: BookingSecrets) => {
      setSecretsState(next);
      try {
        window.localStorage.setItem(secretsKey(tripId), JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [tripId],
  );

  const changeTab = (k: TabKey) => {
    setTab(k);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", k);
    window.history.replaceState(null, "", url.toString());
  };

  const ddayLabel = useMemo(() => {
    if (!state) return "";
    const d = dday(state.trip.startDate);
    if (d > 0) return `D-${d}`;
    if (d === 0) return "D-DAY";
    return d >= -tripNights(state.trip.startDate, state.trip.endDate) ? "여행 중" : "다녀온 여행";
  }, [state]);

  if (!hydrated) {
    return <main className="mx-auto max-w-6xl px-4 py-16 text-sm" style={{ color: "var(--muted)" }}>여행 데이터를 불러오는 중…</main>;
  }
  if (notFound || !state) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-serif text-3xl font-extrabold">여행을 찾지 못했어요</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          <code>{tripId}</code> 여행이 이 브라우저에 없어요. 데모 여행으로 돌아가거나, 랜딩에서 플래너 HTML 파일을 불러와 주세요.
        </p>
        <div className="mt-4 flex gap-2">
          <a href="/" className="btn-ghost">← 랜딩으로</a>
          <a href={`/app/trips/${DEMO_TRIP_ID}`} className="btn-primary">데모 여행 열기</a>
        </div>
      </main>
    );
  }

  const isDemo = state.trip.id === DEMO_TRIP_ID;
  const tabProps = { state, update };

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 md:px-6">
      <header className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <a href="/" className="text-xs font-bold" style={{ color: "var(--muted)" }}>← 트립모아</a>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-3xl font-extrabold tracking-tight md:text-4xl">{state.trip.title}</h1>
              <span className="rounded-full bg-[var(--ink)] px-2.5 py-1 text-xs font-bold text-white">{ddayLabel}</span>
              <span className="rounded-full border border-[var(--line)] px-2.5 py-1 text-xs" style={{ color: "var(--muted)" }}>
                {longDate(state.trip.startDate)} ~ {longDate(state.trip.endDate)} · {tripNights(state.trip.startDate, state.trip.endDate)}박 {state.days.length}일
              </span>
            </div>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              {state.trip.subtitle} · {state.trip.tagline}
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 text-xs md:items-end">
            <div className="flex flex-wrap items-center gap-2">
              {isDemo ? (
                <a href={DEMO_HUB_PATH} target="_blank" rel="noopener noreferrer" className="btn-ghost text-xs">
                  공개 여행기 #0 허브 ↗
                </a>
              ) : (
                <span className="rounded-full border border-[var(--line)] px-2 py-1">임포트한 여행 · 이 브라우저에만 저장</span>
              )}
              <span className="rounded-full border border-[var(--line)] px-2 py-1" title="localStorage에 저장되고, D1이 연결된 배포에서는 서버에도 저장돼요">
                {persist === "d1" ? "D1 저장됨" : persist === "saving" ? "저장 중…" : "브라우저 저장 · D1 미연결"}
              </span>
            </div>
            <span style={{ color: "var(--muted)" }} aria-live="polite">{savedAt ? `자동 저장 ${savedAt}` : "편집하면 자동 저장돼요"}</span>
          </div>
        </div>

        <nav className="mt-4 flex flex-wrap gap-1.5 border-b border-[var(--line)] pb-2" aria-label="플래너 탭">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => changeTab(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${tab === t.key ? "bg-[var(--ink)] text-white" : "bg-white text-[var(--ink)] hover:bg-[var(--paper)] border border-[var(--line)]"}`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            className="ml-auto rounded-full px-3 py-1.5 text-xs underline"
            style={{ color: "var(--muted)" }}
            onClick={() => {
              if (window.confirm("이 브라우저에 저장한 편집 내용을 지우고 처음 상태로 돌아갈까요?")) {
                window.localStorage.removeItem(storageKey(tripId));
                window.localStorage.removeItem(secretsKey(tripId));
                window.location.reload();
              }
            }}
          >
            로컬 편집 초기화
          </button>
        </nav>
      </header>

      {tab === "days" && <DaysTab {...tabProps} />}
      {tab === "stays" && <StaysTab {...tabProps} />}
      {tab === "bookings" && <BookingsTab {...tabProps} secrets={secrets} setSecrets={setSecrets} />}
      {tab === "checks" && <ChecksTab {...tabProps} />}
      {tab === "budget" && <BudgetTab {...tabProps} />}
      {tab === "map" && <MapTab {...tabProps} />}
      {tab === "publish" && <PublishTab {...tabProps} />}

      <footer className="mt-10 border-t border-[var(--line)] pt-4 text-xs" style={{ color: "var(--muted)" }}>
        <p>
          플래너 편집 내용은 이 브라우저(localStorage)에 자동 저장돼요. 예약번호·탑승객 영문명 같은 민감정보는 일반 상태와 다른 키에만 저장되고, 공개 페이지·동선지도에는 들어가지 않아요.
        </p>
      </footer>
    </main>
  );
}
