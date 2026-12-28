"use client";

import type { BookingSecrets, TripState } from "@/lib/types";
import StaysTab from "@/components/planner/StaysTab";
import BookingsTab from "@/components/planner/BookingsTab";
import ChecksTab from "@/components/planner/ChecksTab";
import { formatKrw } from "@/lib/format";

interface Props {
  state: TripState;
  update: (mutator: (draft: TripState) => void) => void;
  secrets: BookingSecrets;
  setSecrets: (next: BookingSecrets) => void;
}

function SectionTitle({ title, desc, right }: { title: string; desc?: string; right?: React.ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 tabIndex={-1} className="font-serif text-2xl font-extrabold tracking-tight outline-none">{title}</h2>
        {desc ? (
          <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
            {desc}
          </p>
        ) : null}
      </div>
      {right}
    </div>
  );
}

const MODE_LABEL: Record<string, string> = { train: "기차", car: "렌터카", flight: "비행기", bus: "버스·트램", ferry: "페리", walk: "도보" };

/** 준비 탭 — 숙소 · 예약 · 체크리스트 · 여행 정보/메모를 한 페이지에 */
export default function PrepTab({ state, update, secrets, setSecrets }: Props) {
  const stayNights = state.stays.reduce((a, s) => a + (s.nights || 0), 0);
  const bookingDone = state.bookings.filter((b) => b.status === 2).length;
  const checkTotal = state.checklists.reduce((a, g) => a + g.items.length, 0);
  const checkDone = state.checklists.reduce((a, g) => a + g.items.filter((i) => i.done).length, 0);

  return (
    <div className="space-y-10" data-testid="prep-tab">
      <nav className="sticky top-0 z-20 -mx-1 flex gap-2 overflow-x-auto bg-[var(--paper)]/95 px-1 py-2 backdrop-blur" aria-label="준비 섹션 이동">
        {[
          ["prep-stays", "숙소"],
          ["prep-bookings", "예약"],
          ["prep-checks", "체크리스트"],
          ["prep-memo", "여행 정보 · 메모"],
        ].map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            onClick={(e) => {
              e.preventDefault();
              const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              const section = document.getElementById(id);
              section?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
              // 키보드 포커스도 섹션 제목으로 옮겨 다음 Tab이 그 섹션부터 이어지게
              section?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
            }}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[var(--line)] bg-white px-4 text-sm font-semibold hover:bg-[var(--paper)]"
          >
            {label}
          </a>
        ))}
      </nav>
      {/* 숙소 */}
      <section id="prep-stays" className="scroll-mt-24">
        <SectionTitle
          title="숙소"
          desc={`${state.stays.length}곳 · ${stayNights}박 · 머무는 곳과 체크인·체크아웃을 정리해요.`}
        />
        <StaysTab state={state} update={update} />
      </section>

      {/* 예약 */}
      <section id="prep-bookings" className="scroll-mt-24">
        <SectionTitle
          title="예약"
          desc={`${state.bookings.length}건 · 완료 ${bookingDone}건 · 항공·숙소·투어 예약을 확인해요. 예약번호 같은 민감정보는 따로 안전하게 보관돼요.`}
        />
        <BookingsTab state={state} update={update} secrets={secrets} setSecrets={setSecrets} />
      </section>

      {/* 체크리스트 */}
      <section id="prep-checks" className="scroll-mt-24">
        <SectionTitle title="체크리스트" desc={`${checkDone}/${checkTotal} 완료 · 출발 전에 챙길 것을 묶음별로 확인해요.`} />
        <ChecksTab state={state} update={update} />
      </section>

      {/* 여행 정보 · 메모 */}
      <section id="prep-memo" className="scroll-mt-24">
        <SectionTitle title="여행 정보 · 메모" desc="나만 보는 메모와 여행 소개 문장을 적어 두는 곳이에요." />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card space-y-3 p-4">
            <label className="block text-xs">
              <span className="label">한 줄 소개</span>
              <input
                className="input mt-1"
                value={state.trip.tagline}
                placeholder="예: 바다와 숲은 충분히. 이동 사이에는 여유를."
                onChange={(e) =>
                  update((d) => {
                    d.trip.tagline = e.target.value;
                  })
                }
              />
            </label>
            <label className="block text-xs">
              <span className="label">나만 보는 메모 (공유·여행기에 나가지 않아요)</span>
              <textarea
                className="input mt-1 min-h-24"
                value={state.trip.privateMemo}
                placeholder="예약할 때 물어볼 것, 챙길 물건 등"
                onChange={(e) =>
                  update((d) => {
                    d.trip.privateMemo = e.target.value;
                  })
                }
                data-testid="prep-private-memo"
              />
            </label>
            <label className="block text-xs">
              <span className="label">참고 안내 (공유 페이지에 함께 보여요)</span>
              <textarea
                className="input mt-1 min-h-16"
                value={state.trip.note}
                placeholder="예: 모든 일정 시각은 현지 시각이에요."
                onChange={(e) =>
                  update((d) => {
                    d.trip.note = e.target.value;
                  })
                }
              />
            </label>
            <label className="block text-xs">
              <span className="label">여행 소개 문장</span>
              <textarea
                className="input mt-1 min-h-16"
                value={state.hubIntro}
                placeholder="이번 여행은 어떤 여행인지 한두 문장으로 소개해 보세요."
                onChange={(e) =>
                  update((d) => {
                    d.hubIntro = e.target.value;
                  })
                }
              />
            </label>
          </div>

          <div className="space-y-4">
            <div className="card p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="label">공식 링크</h3>
                <button
                  type="button"
                  className="btn-ghost px-3.5 text-[13px]"
                  onClick={() =>
                    update((d) => {
                      d.sources.push({ id: `src-${Date.now().toString(36)}`, title: "", url: "", note: "" });
                    })
                  }
                >
                  + 링크 추가
                </button>
              </div>
              {state.sources.length === 0 ? (
                <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>참고할 예약·공식 사이트 링크를 모아 둘 수 있어요.</p>
              ) : (
                <details className="mt-2" open={state.sources.length <= 4}>
                  <summary className="cursor-pointer text-xs font-bold">공식 링크 {state.sources.length}개 {state.sources.length > 4 ? "펼쳐 보기" : ""}</summary>
                  <ul className="mt-2 space-y-2">
                {state.sources.map((s, i) => (
                  <li key={s.id} className="rounded-xl border border-[var(--line)] p-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        className="input min-w-0 grow text-sm font-bold"
                        value={s.title}
                        placeholder="제목"
                        aria-label="링크 제목"
                        onChange={(e) =>
                          update((d) => {
                            d.sources[i].title = e.target.value;
                          })
                        }
                      />
                      <button type="button" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-sm hover:text-red-700" style={{ color: "var(--muted)" }} aria-label="링크 삭제" onClick={() => { if (window.confirm("이 링크를 삭제할까요?")) update((d) => { d.sources.splice(i, 1); }); }}>
                        ✕
                      </button>
                    </div>
                    <input
                      className="input mt-1.5 text-sm"
                      value={s.url}
                      placeholder="https://…"
                      spellCheck={false}
                      aria-label="링크 주소"
                      onChange={(e) =>
                        update((d) => {
                          d.sources[i].url = e.target.value;
                        })
                      }
                    />
                  </li>
                ))}
                  </ul>
                </details>
              )}
            </div>

            <div className="card p-4">
              <h3 className="label">한눈에 보기</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {state.flights.map((f) => (
                  <li key={f.id}>
                    <b>{f.label}</b> <span style={{ color: "var(--muted)" }}>{f.airline} {f.flightNo}</span>
                    <span className="block text-xs" style={{ color: "var(--muted)" }}>{[f.dep, f.arr].filter(Boolean).join(" → ")}</span>
                  </li>
                ))}
                {state.transfers.map((t) => (
                  <li key={t.id} className="text-xs" style={{ color: "var(--muted)" }}>
                    <b style={{ color: "var(--ink)" }}>{t.from} → {t.to}</b> · {MODE_LABEL[t.mode] ?? t.mode} {t.durationLabel}{t.distanceKm ? ` · ${t.distanceKm}km` : ""}
                  </li>
                ))}
                {state.parties.length ? (
                  <li className="text-xs" style={{ color: "var(--muted)" }}>
                    함께하는 기간: {state.parties.map((p) => `${p.name} ${p.start || ""}${p.end ? `~${p.end}` : ""}`.trim()).join(", ")}
                  </li>
                ) : null}
                <li className="text-xs" style={{ color: "var(--muted)" }}>
                  계획 예산 {formatKrw(state.budget.reduce((a, b) => a + b.planKrw, 0))} · 항공·이동 정보는 ‘공유 → 동선 지도 이미지’에서 편집해요.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
