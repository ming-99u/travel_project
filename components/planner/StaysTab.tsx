"use client";

import type { TabProps } from "@/components/planner/types";
import { diffDays } from "@/lib/format";

export default function StaysTab({ state, update }: TabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          머무는 숙소와 체크인·체크아웃을 적어 두면 일차별 칩에 숙소가 함께 보여요. ‘공유 표에 포함’을 켜고 <b>공개 별칭</b>을 넣으면 공유 페이지에는 그 이름만 보여요(실제 이름·메모는 나만 봐요).
        </p>
        <button
          type="button"
          className="btn-ghost shrink-0 text-sm"
          onClick={() => {
            update((d) => {
              d.stays.push({
                id: `s-${Date.now().toString(36)}`,
                namePrivate: "새 숙소",
                namePublic: "",
                period: "",
                periodStart: "",
                periodEnd: "",
                nights: 0,
                area: "",
                notePrivate: "",
                publicNote: "",
                isPublic: false,
                features: [],
              });
            });
            window.setTimeout(() => {
              const inputs = document.querySelectorAll<HTMLInputElement>('[data-testid="stay-name"]');
              const last = inputs[inputs.length - 1];
              last?.scrollIntoView({ block: "center" });
              last?.focus();
              last?.select();
            }, 60);
          }}
        >
          + 숙소 추가
        </button>
      </div>

      {state.stays.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--line)] px-4 py-6 text-center text-sm" style={{ color: "var(--muted)" }}>
          아직 숙소가 없어요. 위 <b style={{ color: "var(--ink)" }}>+ 숙소 추가</b>로 머무는 곳부터 적어 두세요.
        </p>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {state.stays.map((s, i) => (
          <article key={s.id} className={`card p-4 ${s.isPublic ? "ring-1 ring-[var(--teal)]" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold" style={{ color: "var(--muted)" }}>
                숙소 {i + 1} · {s.nights}박
              </span>
              <div className="flex items-center gap-2">
                <label className="flex min-h-11 items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={s.isPublic}
                    onChange={(e) => update((d) => { d.stays[i].isPublic = e.target.checked; })}
                  />
                  공개 표에 포함
                </label>
                <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline" aria-label={`${s.namePrivate || "숙소"} 삭제`} onClick={() => { if (window.confirm("이 숙소를 삭제할까요?")) update((d) => { d.stays.splice(i, 1); }); }}>
                  삭제
                </button>
              </div>
            </div>

            <div className="mt-3 grid gap-2">
              <label className="text-xs">
                <span className="label">숙소 이름 (비공개)</span>
                <input className="input mt-1" value={s.namePrivate} data-testid="stay-name" onChange={(e) => update((d) => { d.stays[i].namePrivate = e.target.value; })} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="col-span-2 text-xs">
                  <span className="label">기간 표기</span>
                  <input className="input mt-1" value={s.period} placeholder="2/19 → 2/22" onChange={(e) => update((d) => { d.stays[i].period = e.target.value; })} />
                </label>
                <label className="text-xs">
                  <span className="label">체크인</span>
                  <input
                    type="date"
                    className="input mt-1"
                    value={s.periodStart}
                    onChange={(e) =>
                      update((d) => {
                        d.stays[i].periodStart = e.target.value;
                        if (d.stays[i].periodEnd) d.stays[i].nights = Math.max(0, diffDays(e.target.value, d.stays[i].periodEnd));
                      })
                    }
                  />
                </label>
                <label className="text-xs">
                  <span className="label">체크아웃</span>
                  <input
                    type="date"
                    className="input mt-1"
                    value={s.periodEnd}
                    onChange={(e) =>
                      update((d) => {
                        d.stays[i].periodEnd = e.target.value;
                        if (d.stays[i].periodStart) d.stays[i].nights = Math.max(0, diffDays(d.stays[i].periodStart, e.target.value));
                      })
                    }
                  />
                </label>
                <label className="text-xs">
                  <span className="label">박</span>
                  <input type="number" min={0} className="input mt-1" value={s.nights} onChange={(e) => update((d) => { d.stays[i].nights = Number(e.target.value) || 0; })} />
                </label>
              </div>
              <label className="text-xs">
                <span className="label">지역</span>
                <input className="input mt-1" value={s.area} onChange={(e) => update((d) => { d.stays[i].area = e.target.value; })} />
              </label>
              <label className="text-xs">
                <span className="label">메모 (비공개)</span>
                <textarea className="input mt-1 min-h-14" value={s.notePrivate} onChange={(e) => update((d) => { d.stays[i].notePrivate = e.target.value; })} />
              </label>
            </div>

            <details className="mt-3 rounded-xl bg-[var(--paper)] p-3">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">
                공유 페이지에 보여 줄 내용{s.namePublic ? ` · ${s.namePublic}` : " (비어 있음)"}
              </summary>
              <div className="mt-2 grid gap-2">
                <label className="text-xs">
                  <span className="label">공개 별칭</span>
                  <input className="input mt-1" value={s.namePublic} placeholder="예: 시내 아파트" onChange={(e) => update((d) => { d.stays[i].namePublic = e.target.value; })} />
                </label>
                <label className="text-xs">
                  <span className="label">공개 특징 (쉼표로 구분)</span>
                  <input
                    className="input mt-1"
                    value={s.features.join(", ")}
                    placeholder="늦은 체크인, 주방"
                    onChange={(e) => update((d) => { d.stays[i].features = e.target.value.split(",").map((v) => v.trim()).filter(Boolean); })}
                  />
                </label>
                <label className="text-xs">
                  <span className="label">공개 메모</span>
                  <input className="input mt-1" value={s.publicNote} onChange={(e) => update((d) => { d.stays[i].publicNote = e.target.value; })} />
                </label>
              </div>
            </details>
          </article>
        ))}
      </div>
    </div>
  );
}
