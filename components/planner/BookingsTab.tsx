"use client";

import { useState } from "react";
import type { Booking, BookingSecrets, BookingStatus } from "@/lib/types";
import type { TabProps } from "@/components/planner/types";

interface Props extends TabProps {
  secrets: BookingSecrets;
  setSecrets: (next: BookingSecrets) => void;
}

const STATUS_LABEL: Record<BookingStatus, string> = { 0: "미확인", 1: "진행 중", 2: "완료" };
const STATUS_STYLE: Record<BookingStatus, string> = {
  0: "bg-stone-100 text-stone-700 border-stone-300",
  1: "bg-amber-50 text-amber-900 border-amber-300",
  2: "bg-emerald-50 text-emerald-900 border-emerald-300",
};
const PRIO_LABEL: Record<string, string> = { "1": "높음", "2": "보통", "3": "낮음" };

export default function BookingsTab({ state, update, secrets, setSecrets }: Props) {
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const list = state.bookings.filter((b) => (filter === "all" ? true : filter === "done" ? b.status === 2 : b.status < 2));
  const done = state.bookings.filter((b) => b.status === 2).length;

  const setSecret = (bookingId: string, key: keyof NonNullable<BookingSecrets[string]>, value: string) => {
    const cur = secrets[bookingId] ?? { pnr: "", confirmationNo: "", checkinCode: "", passengerNames: "", phone: "", notes: "" };
    setSecrets({ ...secrets, [bookingId]: { ...cur, [key]: value } });
  };

  const cycle = (b: Booking): BookingStatus => ((b.status + 1) % 3) as BookingStatus;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {([
          ["all", `전체 ${state.bookings.length}`],
          ["open", `남은 것 ${state.bookings.length - done}`],
          ["done", `완료 ${done}`],
        ] as const).map(([k, label]) => (
          <button key={k} type="button" className={`chip ${filter === k ? "chip-active" : ""}`} onClick={() => setFilter(k)}>
            {label}
          </button>
        ))}
        <button
          type="button"
          className="btn-ghost ml-auto text-sm"
          onClick={() =>
            update((d) => {
              d.bookings.push({ id: `b-${Date.now().toString(36)}`, name: "", dateLabel: "", prio: "2", status: 0, notePrivate: "" });
            })
          }
        >
          + 예약 추가
        </button>
      </div>

      <ul className="space-y-2">
        {list.map((b) => {
          const i = state.bookings.findIndex((x) => x.id === b.id);
          return (
            <li key={b.id} className="card p-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${STATUS_STYLE[b.status]}`}
                  onClick={() => update((d) => { d.bookings[i].status = cycle(b); })}
                  title="누르면 상태가 미확인 → 진행 중 → 완료 순으로 바뀌어요"
                >
                  {STATUS_LABEL[b.status]}
                </button>
                <input className="input w-14" value={b.prio} onChange={(e) => update((d) => { d.bookings[i].prio = (["1", "2", "3"].includes(e.target.value) ? e.target.value : "2") as Booking["prio"]; })} aria-label="우선순위 (1 높음~3 낮음)" title={`우선순위 ${PRIO_LABEL[b.prio]} (1 높음 · 2 보통 · 3 낮음)`} />
                <span className="sr-only">우선순위 {PRIO_LABEL[b.prio]}</span>
                <input className="input w-56 grow font-bold" value={b.name} placeholder="예약 이름 (예: 멜버른행 비행기)" aria-label="예약 이름" onChange={(e) => update((d) => { d.bookings[i].name = e.target.value; })} />
                <input className="input w-40" value={b.dateLabel} placeholder="2/19 · 2/26" aria-label="날짜" onChange={(e) => update((d) => { d.bookings[i].dateLabel = e.target.value; })} />
                <button type="button" className="text-xs text-red-700 underline" onClick={() => { if (window.confirm(`“${b.name || "예약"}”을 삭제할까요?`)) update((d) => { d.bookings.splice(i, 1); }); }}>
                  삭제
                </button>
              </div>
              <textarea
                className="input mt-2 min-h-11 text-sm"
                value={b.notePrivate}
                placeholder="완료 기준·확인할 점 (비공개)"
                aria-label="예약 메모 (비공개)"
                onChange={(e) => update((d) => { d.bookings[i].notePrivate = e.target.value; })}
              />
            </li>
          );
        })}
      </ul>

      <details className="card border-amber-300 p-4">
        <summary className="cursor-pointer text-sm font-bold text-amber-900">
          🔒 민감정보 — 예약번호·PNR·확인번호·탑승객 영문명·전화 ({Object.keys(secrets).filter((k) => Object.values(secrets[k] ?? {}).some(Boolean)).length}건 입력됨)
        </summary>
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          이 칸의 내용은 <b>따로 분리된 저장소</b>에만 들어가요. 공유 페이지·동선 지도 이미지·여행기에는 절대 나가지 않아요. (브라우저에서도 일반 내용과 다른 곳에 저장돼요)
        </p>
        <div className="mt-3 space-y-3">
          {state.bookings.map((b) => {
            const sec = secrets[b.id] ?? { pnr: "", confirmationNo: "", checkinCode: "", passengerNames: "", phone: "", notes: "" };
            return (
              <div key={b.id} className="rounded-xl border border-[var(--line)] p-3">
                <p className="text-sm font-bold">{b.name}</p>
                <div className="mt-2 grid gap-2 md:grid-cols-3">
                  <label className="text-xs">
                    <span className="label">항공 PNR</span>
                    <input className="input mt-1" value={sec.pnr} autoComplete="off" spellCheck={false} onChange={(e) => setSecret(b.id, "pnr", e.target.value)} />
                  </label>
                  <label className="text-xs">
                    <span className="label">예약·확인번호</span>
                    <input className="input mt-1" value={sec.confirmationNo} autoComplete="off" spellCheck={false} onChange={(e) => setSecret(b.id, "confirmationNo", e.target.value)} />
                  </label>
                  <label className="text-xs">
                    <span className="label">체크인 코드</span>
                    <input className="input mt-1" value={sec.checkinCode} autoComplete="off" spellCheck={false} onChange={(e) => setSecret(b.id, "checkinCode", e.target.value)} />
                  </label>
                  <label className="text-xs md:col-span-2">
                    <span className="label">탑승객·예약자 영문명</span>
                    <input className="input mt-1" value={sec.passengerNames} autoComplete="off" spellCheck={false} onChange={(e) => setSecret(b.id, "passengerNames", e.target.value)} />
                  </label>
                  <label className="text-xs">
                    <span className="label">전화번호</span>
                    <input className="input mt-1" value={sec.phone} autoComplete="off" spellCheck={false} onChange={(e) => setSecret(b.id, "phone", e.target.value)} />
                  </label>
                  <label className="text-xs md:col-span-3">
                    <span className="label">비밀 메모</span>
                    <input className="input mt-1" value={sec.notes} onChange={(e) => setSecret(b.id, "notes", e.target.value)} />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className="btn-ghost mt-3 text-sm"
          onClick={() => {
            if (window.confirm("입력한 민감정보를 모두 지울까요?")) setSecrets({});
          }}
        >
          민감정보 비우기
        </button>
      </details>
    </div>
  );
}
