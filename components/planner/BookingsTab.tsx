"use client";

import { useState } from "react";
import type { Booking, BookingSecrets, BookingStatus } from "@/lib/types";
import type { TabProps } from "@/components/planner/types";
import { parseBookingPaste, type ParsedBooking } from "@/lib/booking-paste";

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

export default function BookingsTab({ state, update, secrets, setSecrets }: Props) {
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const [paste, setPaste] = useState("");
  const [parsed, setParsed] = useState<ParsedBooking | null>(null);
  const [keepSecret, setKeepSecret] = useState(true);
  const [pasteMsg, setPasteMsg] = useState("");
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
          <button key={k} type="button" aria-pressed={filter === k} className={`chip ${filter === k ? "chip-active" : ""}`} onClick={() => setFilter(k)}>
            {label}
          </button>
        ))}
        <button
          type="button"
          className="btn-ghost ml-auto text-sm"
          onClick={() => {
            setFilter("all");
            update((d) => {
              d.bookings.push({ id: `b-${Date.now().toString(36)}`, name: "", dateLabel: "", prio: "2", status: 0, notePrivate: "" });
            });
            window.setTimeout(() => {
              const inputs = document.querySelectorAll<HTMLInputElement>('[data-testid="booking-name"]');
              const last = inputs[inputs.length - 1];
              last?.scrollIntoView({ block: "center" });
              last?.focus();
            }, 60);
          }}
        >
          + 예약 추가
        </button>
      </div>


      <details className="card p-4" data-testid="booking-paste">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">예약 메일 붙여넣어 빠르게 추가</summary>
        <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
          예약 확인 메일 내용을 붙여넣으면 이름·날짜·확인번호만 이 화면에서 읽어 미리 보여 줘요. <b>붙여넣은 원문은 서버로 보내거나 저장하지 않고</b>, 추가하면 입력칸을 비워요.
        </p>
        <label className="mt-3 block text-xs">
          <span className="label">예약 메일 내용</span>
          <textarea
            className="input mt-1 min-h-28 text-sm"
            value={paste}
            placeholder="예약 확인 메일의 제목과 본문을 붙여넣어 주세요"
            data-testid="booking-paste-input"
            onChange={(e) => { setPaste(e.target.value); setParsed(null); setPasteMsg(""); }}
          />
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="btn-ghost text-sm" disabled={!paste.trim()} data-testid="booking-paste-parse"
            onClick={() => { const r = parseBookingPaste(paste); setParsed(r); setPasteMsg(r.found.length ? `${r.found.join("·")}을(를) 찾았어요. 맞는지 확인해 주세요.` : "날짜·확인번호를 찾지 못했어요. 이름만으로 추가하거나 직접 고쳐 주세요."); }}>
            내용 읽기
          </button>
          {paste ? (
            <button type="button" className="btn-ghost text-sm" onClick={() => { setPaste(""); setParsed(null); setPasteMsg(""); }}>지우기</button>
          ) : null}
        </div>
        {pasteMsg ? <p className="mt-2 text-xs" role="status">{pasteMsg}</p> : null}
        {parsed ? (
          <div className="mt-3 rounded-xl border border-[var(--line)] p-3" data-testid="booking-paste-preview">
            <div className="grid gap-2 md:grid-cols-2">
              <label className="text-xs"><span className="label">예약 이름</span>
                <input className="input mt-1" value={parsed.name} data-testid="booking-paste-name" onChange={(e) => setParsed({ ...parsed, name: e.target.value })} />
              </label>
              <label className="text-xs"><span className="label">날짜</span>
                <input className="input mt-1" value={parsed.dateLabel} placeholder="예: 2027.02.19" onChange={(e) => setParsed({ ...parsed, dateLabel: e.target.value })} />
              </label>
            </div>
            {parsed.confirmationNo ? (
              <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={keepSecret} onChange={(e) => setKeepSecret(e.target.checked)} />
                확인번호 <b>{parsed.confirmationNo}</b>를 민감정보 칸에 따로 보관하기 (공유·여행기에 나가지 않아요)
              </label>
            ) : null}
            <button type="button" className="btn-primary mt-2 text-sm" data-testid="booking-paste-add"
              onClick={() => {
                const id = `b-${Date.now().toString(36)}`;
                update((d) => { d.bookings.push({ id, name: parsed.name.trim() || "예약", dateLabel: parsed.dateLabel.trim(), prio: "2", status: parsed.confirmationNo ? 2 : 1, notePrivate: "" }); });
                if (parsed.confirmationNo && keepSecret) {
                  setSecrets({ ...secrets, [id]: { pnr: "", confirmationNo: parsed.confirmationNo, checkinCode: "", passengerNames: "", phone: "", notes: "" } });
                }
                setPaste(""); setParsed(null); setFilter("all");
                setPasteMsg("예약을 추가했어요. 붙여넣은 원문은 비웠어요.");
              }}>
              이 예약 추가하기
            </button>
          </div>
        ) : null}
      </details>

      {state.bookings.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--line)] px-4 py-6 text-center text-sm" style={{ color: "var(--muted)" }}>
          아직 예약이 없어요. 위 <b style={{ color: "var(--ink)" }}>+ 예약 추가</b>로 항공·숙소·투어부터 적어 두세요.
        </p>
      ) : list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--line)] px-4 py-6 text-center text-sm" style={{ color: "var(--muted)" }}>
          이 조건에 맞는 예약이 없어요.{" "}
          <button type="button" className="inline-flex min-h-11 items-center font-bold underline" style={{ color: "var(--ink)" }} onClick={() => setFilter("all")}>
            전체 보기
          </button>
        </p>
      ) : null}
      <ul className="space-y-2">
        {list.map((b) => {
          const i = state.bookings.findIndex((x) => x.id === b.id);
          return (
            <li key={b.id} className="card p-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 py-1 text-sm font-bold ${STATUS_STYLE[b.status]}`}
                  onClick={() => update((d) => { d.bookings[i].status = cycle(b); })}
                  title="누르면 상태가 미확인 → 진행 중 → 완료 순으로 바뀌어요"
                  aria-label={`${b.name || "예약"} 상태 ${STATUS_LABEL[b.status]}, 누르면 ${STATUS_LABEL[cycle(b)]}로`}
                >
                  {STATUS_LABEL[b.status]}
                </button>
                <select className="input w-auto shrink-0" value={b.prio} onChange={(e) => update((d) => { d.bookings[i].prio = e.target.value as Booking["prio"]; })} aria-label={`${b.name || "예약"} 우선순위`}>
                  <option value="1">우선순위 높음</option>
                  <option value="2">우선순위 보통</option>
                  <option value="3">우선순위 낮음</option>
                </select>
                <input className="input w-56 grow font-bold" value={b.name} placeholder="예약 이름 (예: 멜버른행 비행기)" aria-label="예약 이름" data-testid="booking-name" onChange={(e) => update((d) => { d.bookings[i].name = e.target.value; })} />
                <input className="input w-40" value={b.dateLabel} placeholder="날짜 (예: 2/19)" aria-label={`${b.name || "예약"} 날짜`} onChange={(e) => update((d) => { d.bookings[i].dateLabel = e.target.value; })} />
                <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline" onClick={() => { if (window.confirm(`“${b.name || "예약"}”을 삭제할까요?`)) update((d) => { d.bookings.splice(i, 1); }); }}>
                  삭제
                </button>
              </div>
              <textarea
                className="input mt-2 min-h-11 text-sm"
                value={b.notePrivate}
                placeholder="완료 기준·확인할 점 (비공개)"
                aria-label={`${b.name || "예약"} 메모 (비공개)`}
                onChange={(e) => update((d) => { d.bookings[i].notePrivate = e.target.value; })}
              />
            </li>
          );
        })}
      </ul>

      <details className="card border-amber-300 p-4">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-amber-900">
          🔒 민감정보 — 예약번호·PNR·확인번호·탑승객 영문명·전화 ({Object.keys(secrets).filter((k) => Object.values(secrets[k] ?? {}).some(Boolean)).length}건 입력됨)
        </summary>
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          이 칸의 내용은 <b>따로 분리된 저장소</b>에만 들어가요. 공유 페이지·동선 지도 이미지·여행기에는 절대 나가지 않아요. (브라우저에서도 일반 내용과 다른 곳에 저장돼요)
        </p>
        {state.bookings.length === 0 ? (
          <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>예약을 먼저 추가하면 예약번호를 여기에 따로 보관할 수 있어요.</p>
        ) : null}
        <div className="mt-3 space-y-3">
          {state.bookings.map((b) => {
            const sec = secrets[b.id] ?? { pnr: "", confirmationNo: "", checkinCode: "", passengerNames: "", phone: "", notes: "" };
            return (
              <div key={b.id} className="rounded-xl border border-[var(--line)] p-3">
                <p className="text-sm font-bold">{b.name || "이름 없는 예약"}</p>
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
        {Object.values(secrets).some((s) => Object.values(s ?? {}).some(Boolean)) ? (
          <button
            type="button"
            className="btn-ghost mt-3 text-sm"
            onClick={() => {
              if (window.confirm("입력한 민감정보를 모두 지울까요?")) setSecrets({});
            }}
          >
            민감정보 비우기
          </button>
        ) : null}
      </details>
    </div>
  );
}
