"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { BookingSecrets, TripOptionSummary, TripState } from "@/lib/types";
import { DEMO_APP_PATH, DEMO_TRIP_ID } from "@/lib/data/trip";
import { dday, longDate, tripNights, formatKrw, formatManwon } from "@/lib/format";
import { summarizeBudget } from "@/lib/budget";
import DaysTab from "@/components/planner/DaysTab";
import StaysTab from "@/components/planner/StaysTab";
import BookingsTab from "@/components/planner/BookingsTab";
import ChecksTab from "@/components/planner/ChecksTab";
import BudgetTab from "@/components/planner/BudgetTab";
import MapTab from "@/components/planner/MapTab";
import PublishTab from "@/components/planner/PublishTab";
import OverviewTab from "@/components/planner/OverviewTab";
import PostsTab from "@/components/planner/PostsTab";
import ShareTab, { type ShareState } from "@/components/planner/ShareTab";

type TabKey = "overview" | "days" | "map" | "budget" | "stays" | "bookings" | "checks" | "posts" | "share" | "publish";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "한눈에" },
  { key: "days", label: "일정" },
  { key: "map", label: "지도·동선" },
  { key: "budget", label: "비용" },
  { key: "stays", label: "숙소" },
  { key: "bookings", label: "예약" },
  { key: "checks", label: "체크리스트" },
  { key: "posts", label: "여행 블로그" },
  { key: "share", label: "공유" },
  { key: "publish", label: "발행 센터" },
];

const EMPTY_SECRETS: BookingSecrets = {};

function storageKey(tripId: string) {
  return `travel-project:trip:${tripId}`;
}
function secretsKey(tripId: string) {
  return `travel-project:secrets:${tripId}`;
}

export default function PlannerWorkspace({ tripId }: { tripId: string }) {
  const router = useRouter();
  const [state, setState] = useState<TripState | null>(null);
  const [secrets, setSecretsState] = useState<BookingSecrets>(EMPTY_SECRETS);
  const [tab, setTab] = useState<TabKey>("overview");
  const [hydrated, setHydrated] = useState(false);
  const [savedAt, setSavedAt] = useState<string>("");
  const [persist, setPersist] = useState<"local" | "d1" | "saving" | "error">("local");
  const [notFound, setNotFound] = useState(false);
  const [meta, setMeta] = useState<{ id: string; slug: string } | null>(null);
  const [options, setOptions] = useState<TripOptionSummary[]>([]);
  const [share, setShare] = useState<ShareState>({ enabled: false, token: null, path: null });
  const [showCompare, setShowCompare] = useState(false);
  const [notice, setNotice] = useState("");
  const [cloning, setCloning] = useState(false);
  const firstSave = useRef(true);
  const saveTimer = useRef<number | null>(null);
  const prevSecrets = useRef<BookingSecrets>(EMPTY_SECRETS);
  const noticeTimer = useRef<number | null>(null);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 4000);
  }, []);

  // ── 처음 불러오기 (D1 → 실패 시 localStorage → 샘플이면 복사 안내) ──
  useEffect(() => {
    let alive = true;
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("tab") as TabKey | null;
      if (q && TABS.some((t) => t.key === q)) setTab(q);
      // 옛 샘플 주소(/app/trips/melbourne-2027)는 개인 여행이 아니라 "복사해서 시작" 안내를 보여 준다
      if (tripId === DEMO_TRIP_ID) {
        setNotFound(true);
        setHydrated(true);
        return;
      }
      try {
        const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`);
        if (res.ok) {
          const data = (await res.json()) as {
            ok: boolean;
            trip: { id: string; slug: string; shareEnabled: boolean; shareToken: string | null };
            state: TripState;
            options: TripOptionSummary[];
          };
          if (!alive) return;
          setState(data.state);
          setMeta({ id: data.trip.id, slug: data.trip.slug });
          setShare({
            enabled: Boolean(data.trip.shareEnabled),
            token: data.trip.shareToken,
            path: data.trip.shareToken ? `/s/${data.trip.shareToken}` : null,
          });
          setOptions(data.options ?? []);
          setPersist("d1");
          setHydrated(true);
          try {
            window.localStorage.setItem(storageKey(tripId), JSON.stringify(data.state));
          } catch {
            /* ignore */
          }
          // 예약 민감정보는 별도 경로로만 불러온다
          try {
            const secRes = await fetch(`/api/trips/${encodeURIComponent(tripId)}/bookings?secrets=1`);
            const sd = (await secRes.json()) as { ok: boolean; secrets?: BookingSecrets };
            if (alive && sd.ok && sd.secrets) {
              setSecretsState(sd.secrets);
              prevSecrets.current = sd.secrets;
            }
          } catch {
            /* ignore */
          }
          return;
        }
      } catch {
        /* 네트워크 실패 → 아래 로컬 캐시 */
      }
      if (!alive) return;
      try {
        const raw = window.localStorage.getItem(storageKey(tripId));
        if (raw && tripId !== DEMO_TRIP_ID) {
          setState(JSON.parse(raw) as TripState);
          setMeta({ id: tripId, slug: tripId });
          setPersist("local");
          flash("서버에 연결하지 못해 이 브라우저에 임시 저장된 내용을 열었어요.");
        } else {
          setNotFound(true);
        }
      } catch {
        setNotFound(true);
      }
      setHydrated(true);
    })();
    return () => {
      alive = false;
    };
  }, [tripId, flash]);

  const update = useCallback((mutator: (draft: TripState) => void) => {
    setState((prev) => {
      if (!prev) return prev;
      const draft = structuredClone(prev);
      mutator(draft);
      return draft;
    });
  }, []);

  // ── 자동 저장 (D1 · 800ms 디바운스 + localStorage 미러) ──────────────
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
      } catch {
        /* 저장 공간이 꽉 찼을 때 무시 */
      }
      if (!meta) return;
      try {
        setPersist("saving");
        const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ state }),
        });
        if (res.ok) {
          setPersist("d1");
          setSavedAt(new Date().toLocaleTimeString("ko-KR", { hour12: false }));
        } else if (res.status === 404) {
          setPersist("error");
          flash("여행을 찾지 못해 저장하지 못했어요. 내 여행 목록에서 다시 열어 주세요.");
        } else {
          setPersist("error");
        }
      } catch {
        setPersist("error");
      }
    }, 800);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state, hydrated, tripId, meta, flash]);

  // ── 예약 민감정보: 바뀐 예약만 별도 테이블(tp_booking_secrets)로 저장 ──
  const setSecrets = useCallback(
    (next: BookingSecrets) => {
      setSecretsState(next);
      const prev = prevSecrets.current;
      prevSecrets.current = next;
      try {
        window.localStorage.setItem(secretsKey(tripId), JSON.stringify(next));
      } catch {
        /* ignore */
      }
      if (!meta) return;
      for (const [bookingId, secret] of Object.entries(next)) {
        if (JSON.stringify(prev[bookingId] ?? {}) === JSON.stringify(secret)) continue;
        void fetch(`/api/trips/${encodeURIComponent(tripId)}/bookings/${encodeURIComponent(bookingId)}/secret`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(secret),
        }).catch(() => undefined);
      }
    },
    [tripId, meta],
  );

  const changeTab = (k: TabKey) => {
    setTab(k);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", k);
    window.history.replaceState(null, "", url.toString());
  };

  const switchOption = async (optionId: string) => {
    setShowCompare(false);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/options`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ optionId }),
      });
      const data = (await res.json()) as { ok: boolean; state?: TripState; options?: TripOptionSummary[] };
      if (data.ok && data.state) {
        // 저장 대기가 있으면 먼저 취소하고 새 안 상태로 교체
        if (saveTimer.current) window.clearTimeout(saveTimer.current);
        setState(data.state);
        firstSave.current = true;
        if (data.options) setOptions(data.options);
        flash("안을 전환했어요.");
      } else flash("안을 전환하지 못했어요.");
    } catch {
      flash("네트워크 오류로 안을 전환하지 못했어요.");
    }
  };

  const cloneOption = async () => {
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/options`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const data = (await res.json()) as { ok: boolean; name?: string; options?: TripOptionSummary[] };
      if (data.ok && data.options) {
        setOptions(data.options);
        flash(`현재 설계를 “${data.name}”으로 복제했어요. 위 칩에서 전환할 수 있어요.`);
      } else flash("안을 복제하지 못했어요.");
    } catch {
      flash("네트워크 오류로 안을 복제하지 못했어요.");
    }
  };

  const deleteOption = async (optionId: string) => {
    if (!window.confirm("이 안을 삭제할까요?")) return;
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/options?optionId=${encodeURIComponent(optionId)}`, { method: "DELETE" });
      const data = (await res.json()) as { ok: boolean; options?: TripOptionSummary[] };
      if (data.ok && data.options) setOptions(data.options);
      else flash("활성 안은 삭제할 수 없어요.");
    } catch {
      flash("삭제하지 못했어요.");
    }
  };

  const cloneDemoHere = async () => {
    setCloning(true);
    try {
      const res = await fetch("/api/trips", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ template: "demo" }) });
      const data = (await res.json()) as { ok: boolean; id?: string };
      if (data.ok && data.id) router.replace(`/app/trips/${data.id}`);
      else flash("샘플 여행을 복사하지 못했어요.");
    } catch {
      flash("네트워크 오류로 샘플 여행을 복사하지 못했어요.");
    } finally {
      setCloning(false);
    }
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
    const isDemoId = tripId === DEMO_TRIP_ID;
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-serif text-3xl font-extrabold">{isDemoId ? "샘플 여행을 내 여행으로 시작해 볼까요?" : "여행을 찾지 못했어요"}</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          {isDemoId ? (
            <>샘플 “멜버른 7박 8일”을 복사해 내 여행으로 시작하면 이 브라우저(게스트 세션)의 D1에 실제로 저장돼요. 원본 샘플은 그대로 남아 있어요.</>
          ) : (
            <>이 브라우저의 내 여행 목록에 없는 여행이에요. 새 여행을 만들거나 샘플로 시작해 보세요.</>
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="/app" className="btn-ghost">← 내 여행</a>
          {isDemoId ? (
            <button type="button" className="btn-primary" disabled={cloning} onClick={() => void cloneDemoHere()} data-testid="clone-demo">
              {cloning ? "복사 중…" : "샘플 여행 복사해서 시작하기"}
            </button>
          ) : null}
          <a href={DEMO_APP_PATH} className="btn-ghost">샘플 보기</a>
        </div>
      </main>
    );
  }

  const tabProps = { state, update };
  const activeOption = options.find((o) => o.isActive);
  const budget = summarizeBudget(state);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 md:px-6">
      <header className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <a href="/app" className="text-xs font-bold" style={{ color: "var(--muted)" }}>← 내 여행</a>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-3xl font-extrabold tracking-tight md:text-4xl">{state.trip.title}</h1>
              <span className="rounded-full bg-[var(--ink)] px-2.5 py-1 text-xs font-bold text-white">{ddayLabel}</span>
              <span className="rounded-full border border-[var(--line)] px-2.5 py-1 text-xs" style={{ color: "var(--muted)" }}>
                {longDate(state.trip.startDate)} ~ {longDate(state.trip.endDate)} · {tripNights(state.trip.startDate, state.trip.endDate)}박 {state.days.length}일
              </span>
            </div>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              {state.trip.subtitle}{state.trip.tagline ? ` · ${state.trip.tagline}` : ""} · {formatManwon(budget.planKrw)} 계획 / {formatKrw(budget.spentKrw)} 지출
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 text-xs md:items-end">
            <div className="flex flex-wrap items-center gap-2">
              {share.enabled && share.path ? (
                <a href={share.path} target="_blank" rel="noopener noreferrer" className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-900">공유 중 ↗</a>
              ) : null}
              <span
                className={`rounded-full border px-2.5 py-1 ${persist === "d1" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : persist === "error" ? "border-red-300 bg-red-50 text-red-800" : "border-[var(--line)]"}`}
                data-testid="save-status"
              >
                {persist === "d1" ? "D1에 저장됨" : persist === "saving" ? "저장 중…" : persist === "error" ? "저장 실패 — 연결 확인" : "브라우저 임시 저장"}
              </span>
            </div>
            <span style={{ color: "var(--muted)" }} aria-live="polite">{savedAt ? `자동 저장 ${savedAt}` : "편집하면 자동 저장돼요"}</span>
          </div>
        </div>

        {/* 안(Option) 칩 + 복제/비교 */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold tracking-wide" style={{ color: "var(--muted)" }}>안(Option)</span>
          {options.map((o) => (
            <span key={o.id} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${o.isActive ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white"}`}>
              <button type="button" onClick={() => !o.isActive && void switchOption(o.id)} className="font-bold" aria-pressed={o.isActive} data-testid={`option-${o.name}`}>
                {o.name}
              </button>
              {!o.isActive && options.length > 1 ? (
                <button type="button" onClick={() => void deleteOption(o.id)} className="opacity-60 hover:opacity-100" aria-label={`${o.name} 삭제`}>×</button>
              ) : null}
            </span>
          ))}
          <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => void cloneOption()} data-testid="option-clone">+ 안 복제</button>
          {options.length > 1 ? (
            <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setShowCompare((v) => !v)} data-testid="option-compare">
              {showCompare ? "비교 닫기" : "안 비교"}
            </button>
          ) : null}
          {activeOption ? <span className="text-[11px]" style={{ color: "var(--muted)" }}>현재: {activeOption.name} · 일정 {activeOption.summary.items}개 · 계획 {formatManwon(activeOption.summary.planKrw)}</span> : null}
        </div>

        {showCompare && options.length > 1 ? (
          <div className="card mt-3 overflow-x-auto p-3" data-testid="option-compare-table">
            <table className="trip-table">
              <thead>
                <tr>
                  <th>안</th>
                  <th>제목</th>
                  <th>일정</th>
                  <th>기간</th>
                  <th>계획 예산</th>
                  <th>지출</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {options.map((o) => (
                  <tr key={o.id} className={o.isActive ? "bg-[var(--paper)]" : ""}>
                    <td><b>{o.name}</b>{o.isActive ? " (사용 중)" : ""}</td>
                    <td>{o.summary.title}</td>
                    <td>{o.summary.items}개 · {o.summary.days}일</td>
                    <td>{o.summary.startDate} ~ {o.summary.endDate} ({o.summary.nights}박)</td>
                    <td>{formatKrw(o.summary.planKrw)}</td>
                    <td>{formatKrw(o.summary.spentKrw)}</td>
                    <td>
                      {!o.isActive ? (
                        <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => void switchOption(o.id)}>이 안으로 전환</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {notice ? <p className="mt-2 rounded-lg bg-[var(--paper)] px-3 py-2 text-xs" role="status" data-testid="workspace-notice">{notice}</p> : null}

        <nav className="mt-4 flex flex-wrap gap-1.5 border-b border-[var(--line)] pb-2" aria-label="플래너 탭">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => changeTab(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${tab === t.key ? "bg-[var(--ink)] text-white" : "border border-[var(--line)] bg-white text-[var(--ink)] hover:bg-[var(--paper)]"}`}
              data-testid={`tab-${t.key}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === "overview" && <OverviewTab {...tabProps} />}
      {tab === "days" && <DaysTab {...tabProps} />}
      {tab === "map" && <MapTab {...tabProps} />}
      {tab === "budget" && <BudgetTab {...tabProps} />}
      {tab === "stays" && <StaysTab {...tabProps} />}
      {tab === "bookings" && <BookingsTab {...tabProps} secrets={secrets} setSecrets={setSecrets} />}
      {tab === "checks" && <ChecksTab {...tabProps} />}
      {tab === "posts" && meta ? <PostsTab tripId={meta.id} tripSlug={meta.slug} dayCount={state.days.length} /> : null}
      {tab === "share" && meta ? <ShareTab tripId={meta.id} tripSlug={meta.slug} share={share} onChange={setShare} /> : null}
      {tab === "publish" && <PublishTab {...tabProps} />}

      <footer className="mt-10 border-t border-[var(--line)] pt-4 text-xs" style={{ color: "var(--muted)" }}>
        <p>
          편집 내용은 D1에 자동 저장돼요(오프라인일 때만 브라우저에 임시 저장). 예약번호·탑승객 영문명 같은 민감정보는 다른 테이블(tp_booking_secrets)에만 따로 저장되고, 공유 페이지·인포그래픽·블로그 글에는 들어가지 않아요.
        </p>
      </footer>
    </main>
  );
}
