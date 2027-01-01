"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { MyTripSummary } from "@/lib/types";
import { dday, formatKrw, formatManwon, longDate, tripNights } from "@/lib/format";

interface PendingInvite {
  id: string;
  tripId: string;
  tripTitle: string;
  ownerName: string;
}

interface ProfileLite {
  id: string;
  handle: string;
  displayName: string;
  email: string | null;
}

function todayIso(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
function plusDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "2026-12-26T15:00:00" (UTC) → "12-27 00:00" (한국 시간) */
function kstDateTime(iso: string): string {
  const s = iso.endsWith("Z") || /[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso.replace(" ", "T")}Z`;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace("T", " ");
  const k = new Date(d.getTime() + 9 * 3600 * 1000);
  return k.toISOString().slice(5, 16).replace("T", " ");
}

export default function MyTrips() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileLite | null>(null);
  const [trips, setTrips] = useState<MyTripSummary[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLInputElement | null>(null);

  const focusNewTrip = useCallback(() => {
    document.getElementById("new-trip")?.scrollIntoView({ block: "start" });
    window.setTimeout(() => titleRef.current?.focus({ preventScroll: true }), 80);
  }, []);

  const today = todayIso();
  const [form, setForm] = useState({ title: "", destination: "", startDate: plusDays(today, 30), endDate: plusDays(today, 33), travelers: 2, currency: "KRW" });
  const [pf, setPf] = useState({ handle: "", displayName: "", email: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const res = await fetch("/api/trips");
      const data = (await res.json()) as { ok: boolean; profile?: ProfileLite; trips?: MyTripSummary[]; invites?: PendingInvite[]; error?: string };
      if (data.ok && data.profile && data.trips) {
        setProfile(data.profile);
        setTrips(data.trips);
        setInvites(data.invites ?? []);
        setPf({ handle: data.profile.handle, displayName: data.profile.displayName, email: data.profile.email ?? "" });
      } else if (res.status === 401 || data.error === "login_required") {
        router.replace("/login?next=/app");
      } else {
        setLoadFailed(true);
        setErr("내 여행 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    } catch {
      setLoadFailed(true);
      setErr("서버에 연결하지 못했어요. 네트워크를 확인해 주세요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // 홈 "새 여행 만들기"에서 오면 목록을 건너뛰고 만들기 폼으로 바로
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      // 컴포저 빠른 시작: 목적지 한 줄을 폼에 미리 채운다
      const dest = params.get("dest")?.trim().slice(0, 40);
      if (dest) {
        setForm((f) => ({
          ...f,
          destination: f.destination || dest,
          title: f.title || `${dest} 여행`,
        }));
      }
      window.setTimeout(focusNewTrip, 120);
    }
  }, [load, focusNewTrip]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setErr("여행 제목을 입력해 주세요.");
      titleRef.current?.focus();
      return;
    }
    if (form.endDate < form.startDate) {
      setErr("종료일이 시작일보다 빨라요. 마지막 날을 다시 골라 주세요.");
      endRef.current?.focus();
      return;
    }
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch("/api/trips", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ template: "blank", ...form }) });
      const data = (await res.json()) as { ok: boolean; id?: string; error?: string };
      if (data.ok && data.id) router.push(`/app/trips/${data.id}`);
      else setErr(data.error === "end_before_start" ? "종료일이 시작일보다 빨라요." : data.error === "invalid_dates" ? "날짜를 다시 확인해 주세요." : "여행을 만들지 못했어요.");
    } catch {
      setErr("네트워크 오류로 만들지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const startDemo = async () => {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/trips", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ template: "demo" }) });
      const data = (await res.json()) as { ok: boolean; id?: string };
      if (data.ok && data.id) router.push(`/app/trips/${data.id}`);
      else setErr("샘플 여행을 시작하지 못했어요.");
    } catch {
      setErr("네트워크 오류로 샘플 여행을 시작하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const respondInvite = async (invite: PendingInvite, accept: boolean) => {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ inviteId: invite.id, accept }),
      });
      const data = (await res.json()) as { ok: boolean; tripId?: string };
      if (data.ok) {
        setInvites((prev) => prev.filter((x) => x.id !== invite.id));
        if (accept && data.tripId) router.push(`/app/trips/${data.tripId}`);
        else setMsg("초대를 거절했어요.");
      } else setErr("초대를 처리하지 못했어요. 초대받은 Google 계정으로 로그인했는지 확인해 주세요.");
    } catch {
      setErr("네트워크 오류로 초대를 처리하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const removeTrip = async (t: MyTripSummary) => {
    if (!window.confirm(`“${t.title}” 여행과 여행기를 모두 삭제할까요? 되돌릴 수 없어요.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(t.id)}`, { method: "DELETE" });
      if (res.ok) {
        setTrips((prev) => prev.filter((x) => x.id !== t.id));
        setMsg("여행을 삭제했어요.");
      } else setErr("삭제하지 못했어요.");
    } catch {
      setErr("네트워크 오류로 삭제하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle: pf.handle, displayName: pf.displayName, email: pf.email }) });
      const data = (await res.json()) as { ok: boolean; profile?: ProfileLite; error?: string };
      if (data.ok && data.profile) {
        setProfile(data.profile);
        setMsg("프로필을 저장했어요. 이메일은 본인 확인용 표시일 뿐 어디에도 공개되지 않아요.");
      } else setErr(data.error === "handle_taken" ? "이미 쓰는 핸들이에요. 다른 핸들을 골라 주세요." : data.error === "invalid_handle" ? "핸들은 영문 소문자·숫자·하이픈 3~30자예요." : data.error === "invalid_email" ? "이메일 형식을 확인해 주세요." : "프로필을 저장하지 못했어요.");
    } catch {
      setErr("네트워크 오류로 저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-5 md:px-6" data-testid="my-trips">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif text-xl font-extrabold tracking-tight">
          트래블모아 <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>내 여행</span>
        </h1>
        <span className="flex items-center gap-2"><a href="/" className="back-btn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg><span>홈</span></a><form method="post" action="/api/auth/logout"><button type="submit" className="btn-ghost text-sm">로그아웃</button></form></span>
      </header>
      {msg ? <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900" role="status">{msg}</p> : null}
      {err ? <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{err}</p> : null}

      {invites.length > 0 ? (
        <section className="card mt-6 p-4 md:p-5" data-testid="pending-invites">
          <h2 className="font-serif text-xl font-extrabold">함께 편집 초대 {invites.length}개</h2>
          <ul className="mt-2 divide-y divide-[var(--line)]">
            {invites.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center gap-2 py-3 text-sm">
                <span className="min-w-0 grow">
                  <b>{invite.tripTitle}</b>
                  <span style={{ color: "var(--muted)" }}> · {invite.ownerName || "동행"} 님이 함께 편집하자고 초대했어요</span>
                </span>
                <button type="button" className="btn-primary px-4 py-1.5 text-sm" disabled={busy} onClick={() => void respondInvite(invite, true)} data-testid={`invite-accept-${invite.id}`}>수락하고 편집</button>
                <button type="button" className="btn-ghost px-4 py-1.5 text-sm" disabled={busy} onClick={() => void respondInvite(invite, false)}>거절</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 내 여행 목록 */}
      <section className="mt-6">
        <div className="flex items-end justify-between gap-2">
          <h2 className="font-serif text-2xl font-extrabold">내 여행 <span className="text-base font-normal" style={{ color: "var(--muted)" }}>{trips.length}개</span></h2>
          <button type="button" className="btn-ghost text-sm" onClick={() => void load()}>새로고침</button>
        </div>
        {loading ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="내 여행 불러오는 중">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card p-4">
                <div className="skeleton h-6 w-2/3" />
                <div className="skeleton mt-3 h-4 w-1/2" />
                <div className="skeleton mt-4 h-11 w-28" />
              </div>
            ))}
          </div>
        ) : loadFailed ? (
          <div className="card mt-4 border-dashed p-8 text-center">
            <p className="font-serif text-xl font-extrabold">목록을 불러오지 못했어요</p>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>여행이 사라진 게 아니에요. 연결을 확인하고 다시 시도해 주세요.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" className="btn-primary" onClick={() => void load()}>다시 불러오기</button>
            </div>
          </div>
        ) : trips.length === 0 ? (
          <div className="card mt-4 border-dashed p-8 text-center">
            <p className="font-serif text-xl font-extrabold">아직 만든 여행이 없어요</p>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>새 여행을 만들거나, 샘플을 복사하거나, 이미 만든 계획을 불러와 시작하세요.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" className="btn-primary" onClick={focusNewTrip}>새 여행 만들기</button>
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => void startDemo()}>샘플 복사해서 시작</button>
              <a href="/#import" className="btn-ghost">계획 불러오기</a>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="trip-list">
            {trips.map((t) => {
              const d = dday(t.startDate);
              const badge = d > 0 ? `D-${d}` : d === 0 ? "D-DAY" : d >= -tripNights(t.startDate, t.endDate) ? "여행 중" : "다녀온 여행";
              return (
                <article key={t.id} className="card flex flex-col p-4" data-testid="trip-card">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-xl font-extrabold leading-tight">{t.title}</h3>
                    <span className="shrink-0 rounded-full bg-[var(--ink)] px-2.5 py-1 text-xs font-bold text-white">{badge}</span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                    {longDate(t.startDate)} ~ {longDate(t.endDate)} · {tripNights(t.startDate, t.endDate)}박 {t.days}일 · 일정 {t.items}개
                  </p>
                  <p className="mt-2 text-sm">
                    계획 <b>{formatManwon(t.planKrw)}</b> · 지출 <b>{formatKrw(t.spentKrw)}</b>
                  </p>
                  <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>최근 수정 {kstDateTime(t.updatedAt)}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <a href={`/app/trips/${t.id}`} className="btn-primary px-4 py-1.5 text-sm">플래너 열기</a>
                    {t.role === "editor" ? (
                      <span className="rounded-full bg-[var(--paper)] px-2.5 py-1 text-xs font-bold" style={{ color: "var(--muted)" }}>함께 편집 중</span>
                    ) : (
                      <>
                        <a href={`/app/trips/${t.id}?tab=share`} className="btn-ghost px-4 py-1.5 text-sm">{t.shareEnabled ? "공유 중" : "공유"}</a>
                        <button type="button" className="ml-auto inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline" disabled={busy} onClick={() => void removeTrip(t)}>삭제</button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>


      <section className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        {/* 새 여행 만들기 */}
        <div className="card scroll-mt-6 p-4 md:p-5" id="new-trip">
          <h2 className="font-serif text-2xl font-extrabold">내 여행 설계하기</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
            여행 제목과 기간을 넣으면 날짜만큼 일차가 생겨요. 만든 뒤 지도에서 장소를 검색해 일정을 넣고, 비용·준비·여행기를 차례로 채우면 돼요.
          </p>
          <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={create}>
            <label className="text-xs sm:col-span-2">
              <span className="label">여행 제목</span>
              <input ref={titleRef} className="input mt-1" value={form.title} aria-invalid={Boolean(err && !form.title.trim())} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="예: 이탈리아 6월 여행" data-testid="new-trip-title" />
            </label>
            <label className="text-xs">
              <span className="label">여행지 (도시, 선택)</span>
              <input className="input mt-1" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="예: 로마" />
            </label>
            <label className="text-xs">
              <span className="label">기본 통화</span>
              <select className="input mt-1" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                {["KRW", "AUD", "EUR", "USD", "JPY", "GBP", "THB", "VND", "SGD", "TWD"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="label">출발일</span>
              <input type="date" className="input mt-1" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </label>
            <label className="text-xs">
              <span className="label">마지막 날 (귀국일)</span>
              <input ref={endRef} type="date" className="input mt-1" value={form.endDate} aria-invalid={form.endDate < form.startDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </label>
            <label className="text-xs">
              <span className="label">여행 인원 (나눠 내기 계산용)</span>
              <input type="number" min={1} max={50} className="input mt-1" value={form.travelers} onChange={(e) => setForm({ ...form, travelers: Math.max(1, Number(e.target.value) || 1) })} />
            </label>
            <div className="flex items-end gap-2">
              <button type="submit" className="btn-primary" disabled={busy} data-testid="new-trip-submit">{busy ? "만드는 중…" : "새 여행 만들기"}</button>
            </div>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3 text-xs" style={{ color: "var(--muted)" }}>
            <span>아직 감이 안 오면</span>
            <button type="button" className="btn-ghost text-sm" disabled={busy} onClick={() => void startDemo()} data-testid="start-demo">
              샘플 “멜버른 7박 8일” 복사해서 시작
            </button>
            <span>· 무료</span>
          </div>
        </div>

        {/* 내 프로필 */}
        <div className="card p-4 md:p-5">
          <h2 className="font-serif text-xl font-extrabold">내 프로필 (선택)</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
            핸들·이메일은 내가 알아보기 쉽게 적어 두는 메모예요. 어디에도 공개되지 않아요.
          </p>
          {profile ? (
            <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={saveProfile}>
              <label className="text-xs">
                <span className="label">핸들 (영문 소문자·숫자·하이픈 3~30자)</span>
                <input className="input mt-1" value={pf.handle} onChange={(e) => setPf({ ...pf, handle: e.target.value })} spellCheck={false} data-testid="profile-handle" />
              </label>
              <label className="text-xs">
                <span className="label">표시 이름</span>
                <input className="input mt-1" value={pf.displayName} onChange={(e) => setPf({ ...pf, displayName: e.target.value })} placeholder="예: 민구의 여행" />
              </label>
              <label className="text-xs sm:col-span-2">
                <span className="label">이메일 (선택 · 비공개)</span>
                <input className="input mt-1" type="email" value={pf.email} onChange={(e) => setPf({ ...pf, email: e.target.value })} placeholder="나중에 알림·연동에 쓸 식별용" data-testid="profile-email" />
              </label>
              <div className="flex items-center gap-2 sm:col-span-2">
                <button type="submit" className="btn-ghost text-sm" disabled={busy}>프로필 저장</button>
                <span className="text-xs" style={{ color: "var(--muted)" }}>계정에 저장돼요</span>
              </div>
            </form>
          ) : (
            <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>{loading ? "불러오는 중…" : loadFailed ? "목록을 다시 불러오면 프로필도 함께 보여요." : "프로필을 불러오지 못했어요."}</p>
          )}
        </div>
      </section>


    </main>
  );
}
