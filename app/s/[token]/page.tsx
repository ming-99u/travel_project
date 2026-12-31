import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getD1 } from "@/lib/db";
import { getSharedTrip, listPublishedPosts } from "@/lib/server/store";
import { buildShareView } from "@/lib/share";
import TripMap, { type TripMapPin } from "@/components/TripMap";
import CopyButton from "@/components/CopyButton";
import ExportButtons from "@/components/ExportButtons";
import { formatKrw, longDate, shortDate, tripNights, weekdayKo } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "공유된 여행 계획",
  robots: { index: false, follow: false, nocache: true },
};

const MODE_LABEL: Record<string, string> = { train: "기차", car: "렌터카", flight: "비행기", bus: "버스·트램", ferry: "페리", walk: "도보" };
const BOOKING_STATUS = ["미확인", "진행 중", "완료"];

export default async function SharedTripPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await getD1();
  if (!db) notFound();
  const shared = await getSharedTrip(db, token);
  if (!shared) notFound();
  const posts = await listPublishedPosts(db, shared.id);
  const view = buildShareView(shared.state, {
    posts: posts.map((p) => ({ slug: p.slug, title: p.title, excerpt: p.excerpt, publishedAt: p.publishedAt })),
    updatedAt: shared.updatedAt,
  });
  const nights = tripNights(view.startDate, view.endDate);

  // 지도 핀: 구간 번호 + 일정 핀(좌표가 있는 항목)
  const pins: TripMapPin[] = [];
  view.segments.forEach((s, i) => {
    if (typeof s.lat === "number" && typeof s.lng === "number") pins.push({ id: `seg-${s.id}`, lat: s.lat, lng: s.lng, label: String(i + 1), color: s.color || "#1f3a5f", tooltip: s.title, kind: "segment" });
  });
  view.days.forEach((d) => {
    d.items.forEach((it, i) => {
      if (typeof it.lat === "number" && typeof it.lng === "number") pins.push({ id: `it-${d.no}-${i}`, lat: it.lat, lng: it.lng, label: String(i + 1), color: "#e46a4f", tooltip: `D${d.no} ${it.placeName || it.text}`, kind: "item" });
    });
  });
  const paths = view.days
    .map((d) => ({ points: d.items.filter((it) => typeof it.lat === "number" && typeof it.lng === "number").map((it) => [it.lat as number, it.lng as number] as [number, number]) }))
    .filter((p) => p.points.length >= 2)
    .map((p) => ({ points: p.points, color: "#0f6b73" }));

  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";
  const shareUrl = `${site}/s/${token}`;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-5 md:px-6" data-testid="shared-trip">
      <header className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="font-serif text-lg font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>트래블모아</a>
        <span>공유된 여행 계획 · 읽기 전용</span>
      </header>

      <section className="mt-5">
        <p className="text-xs font-extrabold tracking-wide" style={{ color: "var(--coral)" }}>공유된 여행 계획 · 한 페이지</p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">{view.title}</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          {longDate(view.startDate)} ~ {longDate(view.endDate)} · {nights}박 {view.daysCount}일 · {view.travelers}인
          {view.subtitle ? ` · ${view.subtitle}` : ""}
        </p>
        {view.tagline ? <p className="mt-2 text-[15px]">{view.tagline}</p> : null}
        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {[`일정 ${view.days.reduce((a, d) => a + d.items.length, 0)}개`, `숙소 ${view.stays.length}곳`, `예약 ${view.bookings.length}건`, `계획 ${formatKrw(view.budget.planKrw)}`, `지출 ${formatKrw(view.budget.spentKrw)}`, `1인당 계획 ${formatKrw(view.budget.planPerPersonKrw)}`].map((c) => (
            <span key={c} className="rounded-full bg-white px-2.5 py-1">{c}</span>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code className="rounded-lg bg-white px-2 py-1 text-xs">{shareUrl}</code>
          <CopyButton text={shareUrl} />
        </div>
        {view.note ? <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>※ {view.note}</p> : null}
        <div className="mt-4">
          <p className="mb-2 text-xs font-bold" style={{ color: "var(--muted)" }}>오프라인·인쇄용으로 저장해 두기 (예약번호·개인 메모는 들어가지 않아요)</p>
          <ExportButtons view={view} />
        </div>
      </section>

      {/* 동선 지도 */}
      <section className="card mt-5 overflow-hidden p-2">
        <TripMap pins={pins} paths={paths} height={380} interactive ariaLabel="공유된 여행 동선 지도" />
        <p className="px-2 pb-1 pt-2 text-[11px]" style={{ color: "var(--muted)" }}>
          구간 번호(진한 색)와 일정 핀(코랄) · 지도 배경 © OpenStreetMap contributors
        </p>
      </section>

      {/* 구간 요약 */}
      {view.segments.length > 0 ? (
        <section className="mt-5">
          <h2 className="font-serif text-2xl font-extrabold">구간 한눈에</h2>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {view.segments.map((s, i) => (
              <li key={s.id} className="card flex items-start gap-3 p-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white" style={{ background: s.color || "#1f3a5f" }}>{i + 1}</span>
                <div>
                  <p className="font-bold">{s.title} <span className="text-xs font-bold" style={{ color: "var(--coral)" }}>{s.nights}박</span></p>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    {s.daysLabel || (s.startDate ? `${shortDate(s.startDate)} ~ ${shortDate(s.endDate)}` : "")}{s.region ? ` · ${s.region}` : ""}{s.audience ? ` · ${s.audience}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* 일차별 타임라인 */}
      <section className="mt-6">
        <h2 className="font-serif text-2xl font-extrabold">일차별 일정</h2>
        <div className="mt-3 space-y-3">
          {view.days.map((d) => (
            <article key={d.no} className="card p-4 md:p-5" data-testid={`shared-day-${d.no}`}>
              <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--line)] pb-2">
                <div>
                  <p className="text-xs font-extrabold" style={{ color: "var(--coral)" }}>DAY {d.no} · {d.date} ({d.weekday || weekdayKo(d.date)})</p>
                  <h3 className="font-serif text-xl font-extrabold">{d.title || `${d.no}일차`}</h3>
                </div>
                {d.summary ? <p className="text-sm" style={{ color: "var(--muted)" }}>{d.summary}</p> : null}
              </header>
              {d.route || d.stay || d.food ? (
                <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
                  {d.route ? `동선: ${d.route}` : ""}{d.stay ? ` · 숙소: ${d.stay}` : ""}{d.food ? ` · 먹거리: ${d.food}` : ""}
                </p>
              ) : null}
              <ul className="mt-2 space-y-1.5">
                {d.items.map((it, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    <span className="w-24 shrink-0 text-xs font-bold" style={{ color: "var(--teal)" }}>{it.time || "–"}</span>
                    <span>
                      {it.text}
                      {it.placeName && it.placeName !== it.text ? <span className="ml-1 text-xs" style={{ color: "var(--muted)" }}>· {it.placeName}</span> : null}
                      {it.publicNote ? <span className="block text-xs" style={{ color: "var(--muted)" }}>{it.publicNote}</span> : null}
                    </span>
                  </li>
                ))}
                {d.items.length === 0 ? <li className="text-xs" style={{ color: "var(--muted)" }}>등록된 일정이 없어요.</li> : null}
              </ul>
              {d.tips.length > 0 ? (
                <ul className="mt-3 space-y-1 rounded-xl bg-[var(--paper)] p-3 text-xs">
                  {d.tips.map((t, i) => (
                    <li key={i}><b>{t.title}</b> {t.text}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {/* 숙소 */}
        <section className="card p-4">
          <h2 className="font-serif text-xl font-extrabold">숙소</h2>
          {view.stays.length === 0 ? <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>등록된 숙소가 없어요.</p> : (
            <ul className="mt-2 divide-y divide-[var(--line)] text-sm">
              {view.stays.map((s, i) => (
                <li key={i} className="py-2">
                  <p className="font-bold">{s.name} <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>{s.period || `${s.nights}박`} · {s.area}</span></p>
                  {s.features.length ? <p className="text-xs" style={{ color: "var(--muted)" }}>{s.features.join(" · ")}</p> : null}
                  {s.note ? <p className="text-xs">{s.note}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 예약 (이름·날짜·상태만) */}
        <section className="card p-4">
          <h2 className="font-serif text-xl font-extrabold">예약 체크</h2>
          <p className="mt-1 text-[11px]" style={{ color: "var(--muted)" }}>예약번호·확인번호·탑승객 정보는 공유되지 않아요.</p>
          {view.bookings.length === 0 ? <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>등록된 예약이 없어요.</p> : (
            <ul className="mt-2 divide-y divide-[var(--line)] text-sm">
              {view.bookings.map((b, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2 py-2">
                  <b>{b.name}</b>
                  <span className="text-xs" style={{ color: "var(--muted)" }}>{b.dateLabel}</span>
                  <span className="ml-auto rounded-full bg-[var(--paper)] px-2 py-0.5 text-[11px] font-bold">{BOOKING_STATUS[b.status] ?? "미확인"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 항공 */}
        {view.flights.length > 0 ? (
          <section className="card p-4">
            <h2 className="font-serif text-xl font-extrabold">항공</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {view.flights.map((f) => (
                <li key={f.id}>
                  <p className="font-bold">{f.label} <span className="font-normal" style={{ color: "var(--muted)" }}>{f.airline} {f.flightNo}</span></p>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>{[f.dep, f.arr].filter(Boolean).join(" → ")}{f.routeNote ? ` · ${f.routeNote}` : ""}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* 체크리스트 */}
        <section className="card p-4">
          <h2 className="font-serif text-xl font-extrabold">준비 체크리스트</h2>
          {view.checklist.length === 0 ? <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>공개된 체크리스트 항목이 없어요.</p> : (
            <div className="mt-2 space-y-2 text-sm">
              {view.checklist.map((g) => (
                <div key={g.group}>
                  <p className="text-xs font-bold">{g.group}</p>
                  <ul className="mt-0.5 list-disc pl-5 text-xs">
                    {g.items.map((it, i) => <li key={i}>{it}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 이동 구간 */}
      {view.transfers.length > 0 ? (
        <section className="card mt-4 p-4">
          <h2 className="font-serif text-xl font-extrabold">이동 구간</h2>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {view.transfers.map((t) => (
              <li key={t.id}>
                <b>{t.from} → {t.to}</b> · {MODE_LABEL[t.mode] ?? t.mode} {t.durationLabel}{t.distanceKm ? ` (${t.distanceKm}km)` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 공개 블로그 글 */}
      {view.posts.length > 0 ? (
        <section className="mt-6">
          <h2 className="font-serif text-2xl font-extrabold">이 여행의 블로그 글</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {view.posts.map((p) => (
              <li key={p.slug}>
                <a href={`/blog/${shared.slug}/${p.slug}`} className="card block p-4 hover:bg-white">
                  <p className="font-serif text-lg font-extrabold">{p.title}</p>
                  {p.excerpt ? <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{p.excerpt}</p> : null}
                  <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{p.publishedAt ? p.publishedAt.slice(0, 10) : ""} · 글 보기 →</p>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="mt-10 border-t border-[var(--line)] pt-4 text-xs" style={{ color: "var(--muted)" }}>
        <p>이 페이지는 공유 링크로만 볼 수 있고 검색에 노출되지 않아요. 예약번호·연락처·개인 메모·지출 내역은 자동으로 빠졌어요.</p>
        <p className="mt-1"><a href="/" className="underline">트래블모아에서 내 여행 설계하기 →</a></p>
      </footer>
    </main>
  );
}
