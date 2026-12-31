"use client";

import { useMemo, useState } from "react";
import type { TabProps } from "@/components/planner/types";
import { buildDay, buildHub, publicBase } from "@/lib/public/build";
import { scanSensitive } from "@/lib/sensitive";
import { COUPANG_BLOCK_MESSAGE, guardAffiliateUrl, PARTNERS } from "@/lib/affiliate";
import { DEMO_HUB_PATH, DEMO_TRIP_ID } from "@/lib/data/trip";

export default function PublishTab({ state, update }: TabProps) {
  const [affForm, setAffForm] = useState({ url: "", label: "", dayId: "", category: "hotel", bookingId: "", linkKind: "product", error: "" });
  const [toast, setToast] = useState("");

  const base = publicBase(state);
  const isDemo = state.trip.id === DEMO_TRIP_ID;
  const hubPath = isDemo ? DEMO_HUB_PATH : base;

  const { hub, days, scan } = useMemo(() => {
    const hubDto = buildHub(state);
    const dayDtos = state.days
      .slice()
      .sort((a, b) => a.no - b.no)
      .map((d) => buildDay(state, d.no))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
    const findings = scanSensitive(JSON.stringify([hubDto, ...dayDtos]));
    return { hub: hubDto, days: dayDtos, scan: findings };
  }, [state]);

  const publicStayCount = state.stays.filter((s) => s.isPublic && s.namePublic).length;
  const publicChecks = state.checklists.reduce((a, g) => a + g.items.filter((i) => i.isPublic).length, 0);
  const activeAff = state.affiliates.filter((a) => a.isActive);

  const checks = [
    { ok: Boolean(state.trip.country && state.trip.city), label: "국가 · 도시 설정", hint: state.trip.country ? `${state.trip.country.name} > ${state.trip.city?.name}` : "발행 전에 국가·도시를 정해요" },
    { ok: Boolean(state.hubIntro.trim()), label: "허브 #0 도입부", hint: state.hubIntro ? "작성됨" : "허브 소개 문장을 넣어요" },
    { ok: hub.itineraryTable.length === state.days.length, label: `일정 표 ${hub.itineraryTable.length}일`, hint: `${state.days.length}일 전체` },
    { ok: publicStayCount > 0, label: `숙소 비교 표 ${publicStayCount}곳`, hint: "숙소 탭에서 공개 표 포함 + 공개 별칭" },
    { ok: publicChecks > 0, label: `공개 체크리스트 ${publicChecks}개`, hint: "체크리스트 탭의 '공개' 항목" },
    { ok: Boolean(state.hero), label: "대표 동선지도", hint: state.hero ? `${state.hero.templateKey} · ${state.hero.preset}` : "동선지도 탭에서 '대표 이미지로 저장'" },
    { ok: scan.length === 0, label: "민감정보 스캔", hint: scan.length === 0 ? `의심 0건 (공개 대상 문장 ${JSON.stringify([hub, ...days]).length.toLocaleString()}자 검사)` : `의심 ${scan.length}건 — 문장을 고치거나 공개를 해제해요` },
    { ok: !activeAff.some((a) => a.partner === "coupang"), label: "제휴 링크 가드", hint: "쿠팡 링크 차단 · rel=sponsored 강제" },
  ];
  const ready = checks.every((c) => c.ok);

  const addAffiliate = () => {
    const guard = guardAffiliateUrl(affForm.url);
    if (!guard.ok) {
      setAffForm({ ...affForm, error: guard.reason ?? "링크를 넣을 수 없어요." });
      return;
    }
    const partner = guard.partner ?? "partner";
    update((d) => {
      d.affiliates.push({
        id: `af-${Date.now().toString(36)}`,
        dayId: affForm.dayId || null,
        partner,
        label: affForm.label.trim() || `${PARTNERS[partner]?.name ?? partner}에서 보기`,
        url: affForm.url.trim(),
        isActive: true,
        category: affForm.category as typeof d.affiliates[number]["category"],
        bookingId: affForm.bookingId || null,
        linkKind: affForm.linkKind as "product" | "search",
      });
    });
    setAffForm({ url: "", label: "", dayId: "", category: "hotel", bookingId: "", linkKind: "product", error: "" });
  };

  const publishSnapshot = () => {
    update((d) => {
      d.publication = { version: d.publication.version + 1, publishedAt: new Date().toISOString() };
    });
    setToast(`v${state.publication.version + 1} 공개 스냅샷을 만들었어요(로컬 데모). 실제 배포에서는 /api/publish 가 D1 blog_snapshots 에 불변 스냅샷으로 저장하고 엣지 캐시 키를 새 버전으로 바꿔요.`);
  };

  return (
    <div className="space-y-4">
      <section className="card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-extrabold">발행 센터</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              공개 대상 문장에서만 스냅샷을 만들어요. 예약·비밀번호·예산·비공개 메모는 빌더가 아예 읽지 않아요.
            </p>
          </div>
          <div className="text-right text-sm">
            <p className="text-xs" style={{ color: "var(--muted)" }}>현재 발행 버전</p>
            <p className="font-serif text-2xl font-extrabold">v{state.publication.version}</p>
          </div>
        </div>

        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {checks.map((c) => (
            <li key={c.label} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${c.ok ? "border-emerald-200 bg-emerald-50/60" : "border-amber-300 bg-amber-50/70"}`}>
              <span className="mt-0.5 text-base leading-none" aria-hidden>{c.ok ? "✓" : "!"}</span>
              <span>
                <b>{c.label}</b>
                <span className="block text-xs" style={{ color: "var(--muted)" }}>{c.hint}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={publishSnapshot} disabled={!ready} className="btn-primary">
            시리즈 전체 발행 · 재발행 (v{state.publication.version + 1})
          </button>
          {isDemo ? (
            <>
              <a className="btn-ghost text-sm" href={hubPath} target="_blank" rel="noopener noreferrer">공개 허브 #0 열기 ↗</a>
              <a className="btn-ghost text-sm" href={`${hubPath}/day/1`} target="_blank" rel="noopener noreferrer">#1 1일차 열기 ↗</a>
            </>
          ) : (
            <span className="text-xs" style={{ color: "var(--muted)" }}>임포트한 여행은 이 브라우저에만 있어요. 공개 페이지는 데모 여행(melbourne-2027)으로 먼저 확인할 수 있어요.</span>
          )}
        </div>
        {!ready ? <p className="mt-2 text-xs text-amber-900">노란 항목을 채우면 발행할 수 있어요.</p> : null}
        {toast ? (
          <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900" role="status">{toast}</p>
        ) : null}
      </section>

      <section className="card p-4">
        <h3 className="label">시리즈 글 목록 (#0 허브 · #1~#N 일차)</h3>
        <ul className="mt-2 divide-y divide-[var(--line)] text-sm">
          <li className="flex flex-wrap items-center gap-2 py-2">
            <span className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-xs font-bold text-white">#0</span>
            <b>{hub.heading}</b>
            <span className="text-xs" style={{ color: "var(--muted)" }}>허브 · 동선지도 · 일정표 · 숙소 비교 · 공개 체크리스트</span>
            <a className="ml-auto inline-flex min-h-11 items-center break-all underline" href={hubPath} target="_blank" rel="noopener noreferrer">{hubPath}</a>
          </li>
          {days.map((d) => (
            <li key={d.seriesNo} className="flex flex-wrap items-center gap-2 py-2">
              <span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-xs font-bold">#{d.seriesNo}</span>
              <b>{d.seriesNo}일차 · {d.title}</b>
              <span className="text-xs" style={{ color: "var(--muted)" }}>{d.date} ({d.weekday}) · 일정 {d.items.length} · 팁 {d.tips.length}{d.hasAffiliate ? " · 제휴 링크" : ""}</span>
              <a className="ml-auto inline-flex min-h-11 items-center break-all underline" href={`${hubPath}/day/${d.seriesNo}`} target="_blank" rel="noopener noreferrer">
                {base}/day/{d.seriesNo}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-4">
        <h3 className="label">제휴 링크 슬롯 (세시간전 · 일반 제휴사만 · 쿠팡 차단)</h3>
        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
          링크가 하나라도 있으면 글 제목 아래에 <b>&ldquo;제공받습니다&rdquo;</b> 배지가 자동으로 붙어요(끌 수 없음). 링크에는 rel=&ldquo;sponsored nofollow noopener noreferrer&rdquo; 가 강제돼요.
        </p>
        <ul className="mt-3 space-y-2">
          {state.affiliates.map((a, i) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm">
              <span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-xs font-bold">{PARTNERS[a.partner]?.name ?? a.partner}</span>
              <span className="text-xs" style={{ color: "var(--muted)" }}>
                {a.dayId ? `${state.days.find((d) => d.id === a.dayId)?.no ?? "?"}일차 글` : "허브(#0)"}
                {a.category ? ` · ${{ hotel: "숙소", flight: "항공", tour: "투어", ticket: "티켓", usim: "유심", car: "렌터카" }[a.category]}` : ""}
                {a.bookingId ? ` · 예약: ${state.bookings.find((b) => b.id === a.bookingId)?.name ?? "연결됨"}` : ""}
                {a.linkKind === "search" ? " · 검색 링크" : ""}
              </span>
              <input className="input w-56 grow" value={a.label} onChange={(e) => update((d) => { d.affiliates[i].label = e.target.value; })} aria-label="링크 라벨" />
              <input className="input w-64" value={a.url} onChange={(e) => update((d) => { d.affiliates[i].url = e.target.value; })} aria-label="링크 URL" spellCheck={false} />
              <label className="flex items-center gap-1 text-xs">
                <input type="checkbox" checked={a.isActive} onChange={(e) => update((d) => { d.affiliates[i].isActive = e.target.checked; })} />
                사용
              </label>
              <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline" onClick={() => { if (window.confirm("이 제휴 링크를 삭제할까요?")) update((d) => { d.affiliates.splice(i, 1); }); }}>삭제</button>
            </li>
          ))}
        </ul>
        <div className="mt-3 grid gap-2 rounded-xl bg-[var(--paper)] p-3 md:grid-cols-[1.4fr_1fr_0.8fr_auto]">
          <input className="input" placeholder="제휴 링크 URL 붙여넣기 (쿠팡은 거부됨)" value={affForm.url} spellCheck={false} onChange={(e) => setAffForm({ ...affForm, url: e.target.value, error: "" })} />
          <input className="input" placeholder="라벨 (예: 아고다에서 보기)" value={affForm.label} onChange={(e) => setAffForm({ ...affForm, label: e.target.value })} />
          <select className="input" value={affForm.dayId} onChange={(e) => setAffForm({ ...affForm, dayId: e.target.value })} aria-label="슬롯 위치">
            <option value="">허브(#0)</option>
            {state.days.map((d) => (
              <option key={d.id} value={d.id}>{d.no}일차 · {d.title}</option>
            ))}
          </select>
          <select className="input" value={affForm.category} onChange={(e) => setAffForm({ ...affForm, category: e.target.value })} aria-label="제휴 카테고리">
            <option value="hotel">숙소</option>
            <option value="flight">항공</option>
            <option value="tour">투어</option>
            <option value="ticket">티켓</option>
            <option value="usim">유심</option>
            <option value="car">렌터카</option>
          </select>
          <select className="input" value={affForm.bookingId} onChange={(e) => setAffForm({ ...affForm, bookingId: e.target.value })} aria-label="연결할 예약 항목">
            <option value="">예약 항목 연결 안 함</option>
            {state.bookings.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select className="input" value={affForm.linkKind} onChange={(e) => setAffForm({ ...affForm, linkKind: e.target.value })} aria-label="링크 종류">
            <option value="product">상품 링크</option>
            <option value="search">검색·목록 링크</option>
          </select>
          <button type="button" className="btn-ghost" onClick={addAffiliate}>추가</button>
        </div>
        {affForm.error ? (
          <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
            {affForm.error === COUPANG_BLOCK_MESSAGE ? COUPANG_BLOCK_MESSAGE : affForm.error}
          </p>
        ) : null}
      </section>
    </div>
  );
}
