"use client";

import { useState } from "react";
import type { TabProps } from "@/components/planner/types";

export default function ChecksTab({ state, update }: TabProps) {
  const [newItem, setNewItem] = useState<Record<string, string>>({});
  const total = state.checklists.reduce((a, g) => a + g.items.length, 0);
  const done = state.checklists.reduce((a, g) => a + g.items.filter((i) => i.done).length, 0);
  const pubCount = state.checklists.reduce((a, g) => a + g.items.filter((i) => i.isPublic).length, 0);
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-4 p-4">
        <div>
          <p className="text-xs" style={{ color: "var(--muted)" }}>전체 진행률</p>
          <p className="font-serif text-2xl font-extrabold">{done} / {total}</p>
        </div>
        <div className="min-w-40 grow">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--line)]">
            <div className="h-full rounded-full bg-[var(--teal)]" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            {pct}% · 공유 페이지에 보여 줄 항목 {pubCount}개
          </p>
        </div>
        <button
          type="button"
          className="btn-ghost text-sm"
          onClick={() =>
            update((d) => {
              d.checklists.push({ id: `c-${Date.now().toString(36)}`, title: "새 체크리스트", items: [] });
            })
          }
        >
          + 묶음 추가
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {state.checklists.map((g, gi) => {
          const gDone = g.items.filter((i) => i.done).length;
          return (
            <article key={g.id} className="card p-4">
              <div className="flex items-center gap-2">
                <input
                  className="input min-w-0 grow basis-0 font-bold"
                  value={g.title}
                  aria-label="체크리스트 묶음 이름"
                  onChange={(e) => update((d) => { d.checklists[gi].title = e.target.value; })}
                />
                <span className="shrink-0 text-xs" style={{ color: "var(--muted)" }}>{gDone}/{g.items.length}</span>
                <button type="button" className="shrink-0 text-xs text-red-700 underline" onClick={() => { if (window.confirm("이 체크리스트 그룹을 삭제할까요?")) update((d) => { d.checklists.splice(gi, 1); }); }}>
                  삭제
                </button>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--line)]">
                <div className="h-full rounded-full bg-[var(--teal)]" style={{ width: `${g.items.length ? (gDone / g.items.length) * 100 : 0}%` }} />
              </div>
              <ul className="mt-2 space-y-1.5">
                {g.items.map((it, ii) => (
                  <li key={it.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={it.done}
                      aria-label="완료"
                      onChange={(e) => update((d) => { d.checklists[gi].items[ii].done = e.target.checked; })}
                    />
                    <input
                      className={`input min-w-0 grow basis-0 text-sm ${it.done ? "line-through opacity-60" : ""}`}
                      value={it.text}
                      onChange={(e) => update((d) => { d.checklists[gi].items[ii].text = e.target.value; })}
                    />
                    <button
                      type="button"
                      title="공유 페이지에도 보여 주기"
                      aria-pressed={it.isPublic}
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-bold ${it.isPublic ? "border-[var(--teal)] bg-[var(--teal)] text-white" : "border-[var(--line)] text-[var(--muted)]"}`}
                      onClick={() => update((d) => { d.checklists[gi].items[ii].isPublic = !d.checklists[gi].items[ii].isPublic; })}
                    >
                      공개
                    </button>
                    <button type="button" className="shrink-0 text-xs text-red-700 underline" onClick={() => update((d) => { d.checklists[gi].items.splice(ii, 1); })}>
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = (newItem[g.id] ?? "").trim();
                  if (!text) return;
                  update((d) => {
                    d.checklists[gi].items.push({ id: `${g.id}-${Date.now().toString(36)}`, text, done: false, isPublic: false });
                  });
                  setNewItem((p) => ({ ...p, [g.id]: "" }));
                }}
              >
                <input
                  className="input min-w-0 grow basis-0 text-sm"
                  value={newItem[g.id] ?? ""}
                  placeholder="항목 추가 후 Enter"
                  onChange={(e) => setNewItem((p) => ({ ...p, [g.id]: e.target.value }))}
                />
                <button type="submit" className="btn-ghost text-sm">추가</button>
              </form>
              <button
                type="button"
                className="mt-2 text-xs underline"
                style={{ color: "var(--muted)" }}
                onClick={() => update((d) => { d.checklists[gi].items.forEach((it) => { it.done = false; }); })}
              >
                이 묶음 체크 초기화
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
