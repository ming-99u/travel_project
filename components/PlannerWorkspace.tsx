"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { BookingSecrets, TripOptionSummary, TripState } from "@/lib/types";
import { DEMO_APP_PATH, DEMO_TRIP_ID } from "@/lib/data/trip";
import { dday, longDate, tripNights, formatKrw, formatManwon } from "@/lib/format";
import OverviewTab from "@/components/planner/OverviewTab";
import BudgetTab from "@/components/planner/BudgetTab";
import PrepTab from "@/components/planner/PrepTab";
import JournalTab from "@/components/planner/JournalTab";
import ShareModal from "@/components/planner/ShareModal";
import { isTextEditingTarget, pushSnapshot, shouldSnapshot } from "@/lib/undo";
import type { ShareState } from "@/components/planner/ShareTab";

type TabKey = "map" | "budget" | "prep" | "posts";

const ALL_TABS: { key: TabKey; label: string }[] = [
  { key: "map", label: "일정·지도" },
  { key: "budget", label: "비용" },
  { key: "prep", label: "준비" },
  { key: "posts", label: "여행기" },
];

/** 예전 10개 탭 주소(?tab=stays 등)도 새 4개 탭으로 이어 준다 */
const LEGACY_TAB_MAP: Record<string, TabKey> = {
  overview: "map",
  days: "map",
  map: "map",
  budget: "budget",
  stays: "prep",
  bookings: "prep",
  checks: "prep",
  posts: "posts",
  publish: "posts",
};

const EMPTY_SECRETS: BookingSecrets = {};

function storageKey(tripId: string) {
  return `travel-project:trip:${tripId}`;
}
function secretsKey(tripId: string) {
  return `travel-project:secrets:${tripId}`;
}
/** 서버에 아직 못 올린 편집이 이 기기에 남아 있다는 표시 */
function dirtyKey(tripId: string) {
  return `travel-project:dirty:${tripId}`;
}

export default function PlannerWorkspace({ tripId }: { tripId: string }) {
  const router = useRouter();
  const [state, setState] = useState<TripState | null>(null);
  const [secrets, setSecretsState] = useState<BookingSecrets>(EMPTY_SECRETS);
  const [tab, setTab] = useState<TabKey>("map");
  const [hydrated, setHydrated] = useState(false);
  const [persist, setPersist] = useState<"local" | "d1" | "saving" | "error">("local");
  const [notFound, setNotFound] = useState(false);
  const [meta, setMeta] = useState<{ id: string; slug: string } | null>(null);
  const [options, setOptions] = useState<TripOptionSummary[]>([]);
  const [share, setShare] = useState<ShareState>({ enabled: false, token: null, path: null });
  const [role, setRole] = useState<"owner" | "editor">("owner");
  const [conflict, setConflict] = useState(false);
  const versionRef = useRef<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [optionMenuOpen, setOptionMenuOpen] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [notice, setNotice] = useState("");
  const [cloning, setCloning] = useState(false);
  const [postsCount, setPostsCount] = useState(0);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const firstSave = useRef(true);
  const saveTimer = useRef<number | null>(null);
  const prevSecrets = useRef<BookingSecrets>(EMPTY_SECRETS);
  const noticeTimer = useRef<number | null>(null);
  const optionMenuRef = useRef<HTMLDivElement | null>(null);
  const undoStack = useRef<TripState[]>([]);
  const lastSnapshotAt = useRef<number | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const stateRef = useRef<TripState | null>(null);
  const metaRef = useRef<{ id: string; slug: string } | null>(null);
  const dirtyRef = useRef(false);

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
      const q = params.get("tab");
      if (q === "share") setShareOpen(true);
      else if (q && LEGACY_TAB_MAP[q]) setTab(LEGACY_TAB_MAP[q]);
      // 옛 샘플 주소(/app/trips/melbourne-2027)는 개인 여행이 아니라 "복사해서 시작" 안내를 보여 준다
      if (tripId === DEMO_TRIP_ID) {
        setNotFound(true);
        setHydrated(true);
        return;
      }
      try {
        const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`);
        if (res.ok) {
        try {
          const saved = (await res.clone().json()) as { version?: number };
          if (typeof saved.version === "number") versionRef.current = saved.version;
        } catch { /* ignore */ }
        setConflict(false);
          const data = (await res.json()) as {
            ok: boolean;
            trip: { id: string; slug: string; shareEnabled: boolean; shareToken: string | null };
            state: TripState;
            options: TripOptionSummary[];
            role?: "owner" | "editor";
            version?: number;
          };
          if (!alive) return;
          // 지난번에 서버로 못 올리고 떠난 편집이 이 기기에 남아 있으면 그쪽을 살린다
          let recovered: TripState | null = null;
          try {
            if (window.localStorage.getItem(dirtyKey(tripId))) {
              const raw = window.localStorage.getItem(storageKey(tripId));
              if (raw && raw !== JSON.stringify(data.state)) recovered = JSON.parse(raw) as TripState;
              else window.localStorage.removeItem(dirtyKey(tripId));
            }
          } catch {
            /* ignore */
          }
          if (recovered) firstSave.current = false;
          setState(recovered ?? data.state);
          setMeta({ id: data.trip.id, slug: data.trip.slug });
          setShare({
            enabled: Boolean(data.trip.shareEnabled),
            token: data.trip.shareToken,
            path: data.trip.shareToken ? `/s/${data.trip.shareToken}` : null,
          });
          setOptions(data.options ?? []);
          setRole(data.role ?? "owner");
          versionRef.current = typeof data.version === "number" ? data.version : null;
          setPersist(recovered ? "saving" : "d1");
          setHydrated(true);
          if (recovered) flash("지난번에 저장하지 못하고 떠난 편집을 이 기기에서 되살렸어요. 다시 저장하고 있어요.");
          try {
            window.localStorage.setItem(storageKey(tripId), JSON.stringify(recovered ?? data.state));
          } catch {
            /* ignore */
          }
          // 여행기 글 개수 (소유자만)
          if ((data.role ?? "owner") === "owner") void fetch(`/api/trips/${encodeURIComponent(tripId)}/posts`)
            .then((r) => r.json())
            .then((pd: { ok: boolean; posts?: unknown[] }) => {
              if (alive && pd.ok && Array.isArray(pd.posts)) setPostsCount(pd.posts.length);
            })
            .catch(() => undefined);
          // 예약 민감정보는 소유자만 별도 경로로 불러온다
          if ((data.role ?? "owner") === "owner") try {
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
    const prev = stateRef.current;
    if (!prev) return;
    const now = Date.now();
    if (shouldSnapshot(lastSnapshotAt.current, now)) {
      undoStack.current = pushSnapshot(undoStack.current, prev);
      lastSnapshotAt.current = now;
      setCanUndo(true);
    }
    const draft = structuredClone(prev);
    mutator(draft);
    stateRef.current = draft;
    setState(draft);
  }, []);

  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    lastSnapshotAt.current = null;
    setCanUndo(undoStack.current.length > 0);
    setState(prev);
    flash("되돌렸어요.");
  }, [flash]);

  // Ctrl/⌘+Z 되돌리기 — 텍스트 입력 중에는 브라우저 기본 동작을 존중한다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== "z") return;
      if (isTextEditingTarget(e.target)) return;
      if (undoStack.current.length === 0) return;
      e.preventDefault();
      undo();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [undo]);

  // ── 자동 저장 (편집 즉시 localStorage 미러 + 800ms 디바운스 D1) ──────
  // 미러를 타이머 안에 두면 저장 전에 떠나거나 탭을 닫을 때 편집이 사라진다.
  const saveNow = useCallback(async (keepalive = false) => {
    const current = stateRef.current;
    if (!current || !metaRef.current) return;
    try {
      setPersist("saving");
      const body = JSON.stringify({ state: current, ...(versionRef.current !== null ? { baseVersion: versionRef.current } : {}) });
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body,
        // keepalive 본문은 브라우저 상한(약 64KB)이 있어 클 때는 일반 요청으로 보낸다
        ...(keepalive && body.length < 60000 ? { keepalive: true } : {}),
      });
      if (res.ok) {
        try {
          const saved = (await res.clone().json()) as { version?: number };
          if (typeof saved.version === "number") versionRef.current = saved.version;
        } catch { /* ignore */ }
        setConflict(false);
        if (stateRef.current === current) {
          dirtyRef.current = false;
          try {
            window.localStorage.removeItem(dirtyKey(tripId));
          } catch {
            /* ignore */
          }
        }
        setPersist("d1");
      } else if (res.status === 409) {
        setPersist("error");
        setConflict(true);
        flash("다른 사람이 먼저 저장했어요. 새로고침하면 최신 내용을 볼 수 있어요. 이 기기의 편집은 남아 있어요.");
      } else if (res.status === 404) {
        setPersist("error");
        flash("여행을 찾지 못해 저장하지 못했어요. 내 여행 목록에서 다시 열어 주세요.");
      } else {
        setPersist("error");
      }
    } catch {
      setPersist("error");
    }
  }, [tripId, flash]);

  useEffect(() => {
    stateRef.current = state;
    metaRef.current = meta;
  }, [state, meta]);

  useEffect(() => {
    if (!hydrated || !state) return;
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    try {
      window.localStorage.setItem(storageKey(tripId), JSON.stringify(state));
      window.localStorage.setItem(dirtyKey(tripId), String(Date.now()));
    } catch {
      /* 저장 공간이 꽉 찼을 때 무시 */
    }
    dirtyRef.current = true;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void saveNow(), 800);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state, hydrated, tripId, saveNow]);

  // 떠나거나 화면이 숨을 때, 연결이 돌아올 때 못 올린 편집을 마저 올린다
  useEffect(() => {
    const flush = () => {
      if (dirtyRef.current) void saveNow(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", flush);
    };
  }, [saveNow]);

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

  // 안 메뉴 바깥 클릭·Escape 시 닫기 (Escape면 버튼으로 포커스 복귀)
  useEffect(() => {
    if (!optionMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (optionMenuRef.current && !optionMenuRef.current.contains(e.target as Node)) setOptionMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOptionMenuOpen(false);
      optionMenuRef.current?.querySelector<HTMLButtonElement>('[data-testid="option-menu-button"]')?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [optionMenuOpen]);

  useEffect(() => {
    try {
      setShowOnboarding(window.localStorage.getItem(`travel-project:onboarded:${tripId}`) !== "1");
    } catch {
      setShowOnboarding(true);
    }
  }, [tripId]);

  const dismissOnboarding = useCallback(() => {
    setShowOnboarding(false);
    try {
      window.localStorage.setItem(`travel-project:onboarded:${tripId}`, "1");
    } catch {
      /* ignore */
    }
  }, [tripId]);

  const changeTab = useCallback((k: TabKey) => {
    setTab(k);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", k);
    window.history.replaceState(null, "", url.toString());
  }, []);

  const jumpTab = useCallback(
    (k: TabKey, anchor?: string) => {
      changeTab(k);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (anchor) {
        window.setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }), 80);
      } else {
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
      }
    },
    [changeTab],
  );

  const refreshOptions = useCallback(async () => {
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { ok: boolean; options?: TripOptionSummary[] };
      if (data.ok && data.options) setOptions(data.options);
    } catch {
      /* ignore */
    }
  }, [tripId]);

  const switchOption = async (optionId: string) => {
    setShowCompare(false);
    setOptionMenuOpen(false);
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
        undoStack.current = [];
        lastSnapshotAt.current = null;
        setCanUndo(false);
        dirtyRef.current = false;
        try {
          window.localStorage.removeItem(dirtyKey(tripId));
        } catch {
          /* ignore */
        }
        if (data.options) setOptions(data.options);
        flash("안을 바꿨어요.");
      } else flash("안을 바꾸지 못했어요.");
    } catch {
      flash("네트워크 오류로 안을 바꾸지 못했어요.");
    }
  };

  const cloneOption = async () => {
    setOptionMenuOpen(false);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/options`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const data = (await res.json()) as { ok: boolean; name?: string; options?: TripOptionSummary[] };
      if (data.ok && data.options) {
        setOptions(data.options);
        flash(`지금 설계를 “${data.name}”으로 복제했어요. 위 안 메뉴에서 바꿀 수 있어요.`);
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
      else flash("지금 쓰는 안은 삭제할 수 없어요.");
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
    return (
      <main className="mx-auto max-w-6xl px-4 py-10" aria-busy="true" aria-label="여행을 불러오는 중">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton mt-4 h-4 w-80 max-w-full" />
        <div className="skeleton mt-8 h-64 w-full" />
        <div className="skeleton mt-4 h-40 w-full" />
      </main>
    );
  }
  if (notFound || !state) {
    const isDemoId = tripId === DEMO_TRIP_ID;
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-serif text-3xl font-extrabold">{isDemoId ? "샘플 여행을 내 여행으로 시작해 볼까요?" : "여행을 찾지 못했어요"}</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          {isDemoId ? (
            <>샘플 “멜버른 7박 8일”을 복사하면 내 여행으로 바로 시작할 수 있어요. 원본 샘플은 그대로 남아 있어요.</>
          ) : (
            <>이 브라우저의 내 여행 목록에 없는 여행이에요. 새 여행을 만들거나 샘플로 시작해 보세요.</>
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="/app" className="back-btn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg><span>내 여행</span></a>
          {isDemoId ? (
            <button type="button" className="btn-primary" disabled={cloning} onClick={() => void cloneDemoHere()} data-testid="clone-demo">
              {cloning ? "복사 중…" : "샘플 여행 복사해서 시작하기"}
            </button>
          ) : null}
          <a href="/sample" className="btn-ghost">샘플 미리보기</a>
        </div>
      </main>
    );
  }

  const TABS = role === "owner" ? ALL_TABS : ALL_TABS.filter((t) => t.key !== "posts");
  const activeOption = options.find((o) => o.isActive);
  const optionName = activeOption?.name ?? "기본안";
  const saveLabel = persist === "d1" ? "자동 저장됨" : persist === "saving" ? "저장 중…" : persist === "error" ? "저장 실패 — 연결 확인" : "이 브라우저에만 저장됨";

  return (
    <main className="planner-main-pad mx-auto max-w-7xl px-4 pt-5 md:px-6">
      <header className="mb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <a href="/app" className="back-btn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg><span>내 여행</span></a>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="font-serif text-2xl font-extrabold tracking-tight md:text-[32px] md:leading-tight">{state.trip.title}</h1>
              <span className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-[11px] font-bold text-white">{ddayLabel}</span>
              <span className="text-xs" style={{ color: "var(--muted)" }}>
                {longDate(state.trip.startDate)} ~ {longDate(state.trip.endDate)} · {tripNights(state.trip.startDate, state.trip.endDate)}박 {state.days.length}일
              </span>
            </div>

            {/* 안 드롭다운: 소유자만 전환·복제·비교 */}
            {role === "editor" ? (
              <span className="mt-1.5 inline-flex min-h-11 items-center rounded-full border border-[var(--line)] bg-white px-3.5 text-[13px] font-semibold" data-testid="coedit-badge">함께 편집 중</span>
            ) : null}
            <div className={`relative mt-1.5 ${role === "owner" ? "inline-block" : "hidden"}`} ref={optionMenuRef}>
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--line)] bg-white px-3.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--paper)]"
                onClick={() => {
                  setOptionMenuOpen((v) => !v);
                  if (!optionMenuOpen) void refreshOptions();
                }}
                aria-haspopup="menu"
                aria-expanded={optionMenuOpen}
                data-testid="option-menu-button"
              >
                {optionName}
                <span aria-hidden className="text-[10px]" style={{ color: "var(--muted)" }}>▾</span>
              </button>
              {optionMenuOpen ? (
                <div className="absolute left-0 top-full z-40 mt-1 w-60 rounded-2xl border border-[var(--line)] bg-white p-1.5 shadow-xl" role="menu" data-testid="option-menu">
                  {options.map((o) => (
                    <div key={o.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={o.isActive}
                        onClick={() => (o.isActive ? setOptionMenuOpen(false) : void switchOption(o.id))}
                        className={`flex min-h-11 min-w-0 grow items-center gap-1.5 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-[var(--paper)] ${o.isActive ? "font-extrabold" : ""}`}
                        data-testid={`option-${o.name}`}
                      >
                        <span className="w-3 shrink-0" style={{ color: "var(--teal)" }}>{o.isActive ? "✓" : ""}</span>
                        <span className="truncate">{o.name}</span>
                      </button>
                      {!o.isActive && options.length > 1 ? (
                        <button type="button" onClick={() => void deleteOption(o.id)} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-sm hover:bg-red-50 hover:text-red-700" style={{ color: "var(--muted)" }} aria-label={`${o.name} 삭제`}>
                          ✕
                        </button>
                      ) : null}
                    </div>
                  ))}
                  <div className="my-1 border-t border-[var(--line)]" />
                  <button type="button" role="menuitem" className="flex min-h-11 w-full items-center rounded-xl px-2.5 py-2 text-left text-sm hover:bg-[var(--paper)]" onClick={() => void cloneOption()} data-testid="option-clone">
                    + 안 복제 (지금 설계를 하나 더)
                  </button>
                  {options.length > 1 ? (
                    <button
                      type="button"
                      role="menuitem"
                      className="flex min-h-11 w-full items-center rounded-xl px-2.5 py-1.5 text-left text-sm hover:bg-[var(--paper)]"
                      onClick={() => {
                        setOptionMenuOpen(false);
                        setShowCompare(true);
                        void refreshOptions();
                      }}
                      data-testid="option-compare"
                    >
                      안 비교하기
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3 pt-5 md:pt-6">
            <span className="text-xs" style={{ color: "var(--muted)" }} data-testid="save-status" aria-live="polite">
              {saveLabel}
            </span>
            {persist === "error" ? (
              <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => void saveNow()} data-testid="save-retry">
                다시 저장
              </button>
            ) : null}
            <button
              type="button"
              className="btn-ghost px-3 py-1.5 text-sm disabled:opacity-40"
              disabled={!canUndo}
              onClick={undo}
              title="마지막 수정을 되돌려요 (Ctrl+Z)"
              data-testid="undo-button"
            >
              되돌리기
            </button>
            <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={() => setShareOpen(true)} data-testid="share-open-button">
              {role === "owner" ? "공유" : "함께 편집"}
            </button>
          </div>
        </div>

        {showCompare && options.length > 1 ? (
          <div className="card mt-3 overflow-x-auto p-3" data-testid="option-compare-table">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold">안 비교</h3>
              <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm underline" style={{ color: "var(--muted)" }} onClick={() => setShowCompare(false)}>
                닫기
              </button>
            </div>
            <table className="trip-table">
              <thead>
                <tr>
                  <th>안</th>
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
                    <td><b>{o.name}</b>{o.isActive ? " (지금 쓰는 안)" : ""}</td>
                    <td>{o.summary.items}개 · {o.summary.days}일</td>
                    <td>{o.summary.startDate} ~ {o.summary.endDate} ({o.summary.nights}박)</td>
                    <td>{formatManwon(o.summary.planKrw)}</td>
                    <td>{formatKrw(o.summary.spentKrw)}</td>
                    <td>
                      {!o.isActive ? (
                        <button type="button" className="btn-ghost px-3.5 text-[13px]" onClick={() => void switchOption(o.id)}>
                          이 안으로 바꾸기
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {showOnboarding ? (
          <div className="planner-onboarding" role="note" data-testid="planner-onboarding">
            <p>
              <b>처음이세요?</b> 장소 검색으로 일정을 넣고, 날짜별 골라놓기에서 숙소·투어를 모은 뒤, 비용·준비 탭을 채우면 돼요. 바꾸면 자동 저장돼요.
            </p>
            <button type="button" className="planner-onboarding-close" onClick={dismissOnboarding} aria-label="안내 닫기">
              알겠어요
            </button>
          </div>
        ) : null}

        {conflict ? (
          <p className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900" role="alert" data-testid="version-conflict">
            다른 사람이 먼저 저장했어요. 최신 내용을 보려면 새로고침해 주세요.
            <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => window.location.reload()}>새로고침</button>
          </p>
        ) : null}
        {notice ? (
          <p className="mt-2 rounded-xl bg-[var(--paper)] px-3 py-2 text-xs" role="status" data-testid="workspace-notice">
            {notice}
          </p>
        ) : null}

        <nav className="sticky top-0 z-30 mt-4 hidden gap-7 border-b border-[var(--line)] bg-[var(--paper)]/90 backdrop-blur md:flex" aria-label="플래너 탭">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => changeTab(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={`-mb-px min-h-11 border-b-2 px-1 pb-2.5 pt-2 text-[15px] font-semibold transition ${
                tab === t.key ? "border-[var(--ink)] text-[var(--ink)]" : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
              data-testid={`tab-${t.key}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === "map" ? <OverviewTab state={state} update={update} postsCount={postsCount} onOpenTab={jumpTab} /> : null}
      {tab === "budget" ? <BudgetTab state={state} update={update} /> : null}
      {tab === "prep" ? <PrepTab state={state} update={update} secrets={secrets} setSecrets={setSecrets} /> : null}
      {tab === "posts" && role === "owner" && meta ? <JournalTab state={state} update={update} tripId={meta.id} tripSlug={meta.slug} onCountChange={setPostsCount} /> : null}

      {meta ? (
        <ShareModal
          open={shareOpen}
          onClose={() => {
            setShareOpen(false);
            const url = new URL(window.location.href);
            if (url.searchParams.get("tab") === "share") {
              url.searchParams.set("tab", tab);
              window.history.replaceState(null, "", url.toString());
            }
          }}
          tripId={meta.id}
          tripSlug={meta.slug}
          share={share}
          onChange={setShare}
          state={state}
          update={update}
          role={role}
        />
      ) : null}

      <footer className="mt-10 border-t border-[var(--line)] pt-4 text-xs" style={{ color: "var(--muted)" }}>
        <p>편집 내용은 자동으로 저장돼요. 예약번호·탑승객 영문명 같은 민감정보는 공유 페이지와 여행기에 나가지 않아요.</p>
        <p className="mt-2 flex gap-4 font-bold">
          <a href="/privacy" className="inline-flex min-h-11 items-center underline">개인정보처리방침</a>
          <a href="/terms" className="inline-flex min-h-11 items-center underline">이용약관</a>
        </p>
      </footer>

      <nav className="planner-bottom-nav" aria-label="플래너 탭">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => changeTab(t.key)}
            aria-current={tab === t.key ? "page" : undefined}
            data-testid={`tab-mobile-${t.key}`}
          >
            <span className="dot" aria-hidden />
            {t.label}
          </button>
        ))}
      </nav>
    </main>
  );
}
