"use client";

import { useState } from "react";
import type { TabProps } from "@/components/planner/types";
import { shortDate, weekdayKo } from "@/lib/format";

export default function DaysTab({ state, update }: TabProps) {
  const days = [...state.days].sort((a, b) => a.no - b.no);
  const [selectedNo, setSelectedNo] = useState(1);
  const day = days.find((d) => d.no === selectedNo) ?? days[0];
  if (!day) return <p className="text-sm">일정이 없어요.</p>;
  const di = state.days.findIndex((d) => d.id === day.id);
  const doneCount = day.items.filter((i) => i.done).length;

  const go = (no: number) => setSelectedNo(Math.min(days.length, Math.max(1, no)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="날짜 선택">
        {days.map((d) => (
          <button
            key={d.id}
            type="button"
            role="tab"
            aria-selected={d.no === day.no}
            onClick={() => setSelectedNo(d.no)}
            className={`chip ${d.no === day.no ? "chip-active" : ""}`}
          >
            <b>{d.no}일차</b> <span className="opacity-70">{shortDate(d.date)}</span>
          </button>
        ))}
      </div>

      <article className="card p-4 md:p-5">
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--line)] pb-3">
          <div>
            <p className="text-xs font-bold tracking-wide" style={{ color: "var(--coral)" }}>
              DAY {day.no} · {day.date} ({weekdayKo(day.date)})
            </p>
            <input
              className="mt-1 w-full bg-transparent font-serif text-2xl font-extrabold outline-none focus:bg-[var(--paper)] md:text-3xl"
              value={day.title}
              aria-label="일차 제목"
              onChange={(e) => update((d) => { d.days[di].title = e.target.value; })}
            />
          </div>
          <div className="flex items-center gap-1">
            <button type="button" className="btn-ghost px-2 py-1 text-sm" onClick={() => go(day.no - 1)} disabled={day.no === 1}>← 이전</button>
            <span className="text-xs" style={{ color: "var(--muted)" }}>{day.no}/{days.length} · 완료 {doneCount}/{day.items.length}</span>
            <button type="button" className="btn-ghost px-2 py-1 text-sm" onClick={() => go(day.no + 1)} disabled={day.no === days.length}>다음 →</button>
          </div>
        </header>

        <div className="mt-3 grid gap-2 md:grid-cols-2">
          <label className="text-xs">
            <span className="label">한 줄 요약</span>
            <input className="input mt-1" value={day.summary} onChange={(e) => update((d) => { d.days[di].summary = e.target.value; })} />
          </label>
          <label className="text-xs">
            <span className="label">동선</span>
            <input className="input mt-1" value={day.route} onChange={(e) => update((d) => { d.days[di].route = e.target.value; })} />
          </label>
          <label className="text-xs">
            <span className="label">숙소</span>
            <input className="input mt-1" value={day.stay} onChange={(e) => update((d) => { d.days[di].stay = e.target.value; })} />
          </label>
          <label className="text-xs">
            <span className="label">먹거리</span>
            <input className="input mt-1" value={day.food} onChange={(e) => update((d) => { d.days[di].food = e.target.value; })} />
          </label>
          <label className="text-xs md:col-span-2">
            <span className="label">도입부 (공개 글에 사람이 쓴 문장으로 들어가요)</span>
            <textarea className="input mt-1 min-h-16" value={day.intro} onChange={(e) => update((d) => { d.days[di].intro = e.target.value; })} />
          </label>
        </div>

        <h3 className="label mt-5">일정 {day.items.length}개</h3>
        <ul className="mt-2 space-y-2">
          {day.items.map((it, ii) => {
            const isPublicNote = Boolean(it.publicNote) && it.publicNote === it.note;
            return (
              <li key={it.id} className="rounded-xl border border-[var(--line)] p-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={it.done}
                    aria-label="완료"
                    onChange={(e) => update((d) => { d.days[di].items[ii].done = e.target.checked; })}
                  />
                  <input
                    className="input w-28"
                    value={it.time}
                    placeholder="시간"
                    aria-label="시간"
                    onChange={(e) => update((d) => { d.days[di].items[ii].time = e.target.value; })}
                  />
                  <input
                    className={`input min-w-0 grow basis-0 ${it.done ? "line-through opacity-60" : ""}`}
                    value={it.text}
                    placeholder="일정 내용"
                    aria-label="일정 내용"
                    onChange={(e) => update((d) => { d.days[di].items[ii].text = e.target.value; })}
                  />
                  <button
                    type="button"
                    className="text-xs text-red-700 underline"
                    onClick={() => { if (window.confirm("이 일정을 삭제할까요?")) update((d) => { d.days[di].items.splice(ii, 1); }); }}
                  >
                    삭제
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    className="input min-w-0 grow basis-0"
                    value={it.note}
                    placeholder="메모 (비공개 — 공개 글에는 나가지 않아요)"
                    aria-label="개인 메모"
                    onChange={(e) =>
                      update((d) => {
                        const item = d.days[di].items[ii];
                        const wasPublic = item.publicNote && item.publicNote === item.note;
                        item.note = e.target.value;
                        if (wasPublic) item.publicNote = e.target.value;
                      })
                    }
                  />
                  <label className="flex shrink-0 items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={isPublicNote}
                      onChange={(e) =>
                        update((d) => {
                          const item = d.days[di].items[ii];
                          item.publicNote = e.target.checked ? item.note : "";
                        })
                      }
                    />
                    공개 메모로 내보내기
                  </label>
                </div>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className="btn-ghost mt-2 text-sm"
          onClick={() =>
            update((d) => {
              d.days[di].items.push({ id: `${day.id}-i${Date.now().toString(36)}`, time: "", text: "", note: "", publicNote: "", done: false, isPublic: true });
            })
          }
        >
          + 일정 추가
        </button>

        <h3 className="label mt-5">팁 {day.tips.length}개</h3>
        <ul className="mt-2 space-y-2">
          {day.tips.map((t, ti) => (
            <li key={t.id} className="rounded-xl border border-[var(--line)] p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="input w-56 font-bold"
                  value={t.title}
                  placeholder="팁 제목"
                  onChange={(e) => update((d) => { d.days[di].tips[ti].title = e.target.value; })}
                />
                <label className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={t.isPublic} onChange={(e) => update((d) => { d.days[di].tips[ti].isPublic = e.target.checked; })} />
                  공개 글에 포함
                </label>
                <button type="button" className="ml-auto inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline" onClick={() => { if (window.confirm("이 팁을 삭제할까요?")) update((d) => { d.days[di].tips.splice(ti, 1); }); }}>
                  삭제
                </button>
              </div>
              <textarea
                className="input mt-2 min-h-14"
                value={t.text}
                placeholder="팁 내용"
                onChange={(e) => update((d) => { d.days[di].tips[ti].text = e.target.value; })}
              />
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn-ghost mt-2 text-sm"
          onClick={() =>
            update((d) => {
              d.days[di].tips.push({ id: `${day.id}-t${Date.now().toString(36)}`, title: "", text: "", isPublic: false });
            })
          }
        >
          + 팁 추가
        </button>
      </article>
    </div>
  );
}
