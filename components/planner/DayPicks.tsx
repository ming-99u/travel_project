"use client";

import { useState } from "react";
import { AffiliateInline } from "@/components/AffiliateSlot";
import {
  PICK_CATEGORIES,
  PICK_STATUS_LABEL,
  addPick,
  pickCategoryLabel,
  picksForDay,
  plannerSearchLinks,
  removePick,
  togglePickStatus,
  validatePickInput,
} from "@/lib/picks";
import type { Day, PickCategory, TripState } from "@/lib/types";

/**
 * 일자별 골라놓기 — 숙소·렌터카·투어를 제휴 검색 링크로 찾아보고,
 * 마음에 드는 상품 링크를 이 날짜에 기록해 둔다. 나중에 링크로 들어가 결제.
 * 검색 링크는 전부 세시간전 제휴 링크이며 고지가 함께 표시된다.
 * 템플릿이 없는 도시는 일반 예약 링크로 대체하지 않고 안내만 보여준다.
 */
export default function DayPicks({
  state,
  day,
  update,
}: {
  state: TripState;
  day: Day;
  update: (mutator: (draft: TripState) => void) => void;
}) {
  const city = state.trip.city?.name ?? "";
  const searchLinks = plannerSearchLinks(city);
  const picks = picksForDay(state, day.id);
  const [category, setCategory] = useState<PickCategory>("hotel");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [memo, setMemo] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    const input = { dayId: day.id, category, label, url, memo };
    const v = validatePickInput(input);
    if (!v.ok) {
      setError(v.reason);
      return;
    }
    update((d) => {
      addPick(d, input);
    });
    setLabel("");
    setUrl("");
    setMemo("");
    setError("");
  };

  return (
    <section aria-label={`${day.no}일차 숙소·렌터카·투어 골라놓기`} className="mt-5">
      <h3 className="label">숙소·렌터카·투어 골라놓기 {picks.length > 0 ? `${picks.length}개` : ""}</h3>
      <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
        검색해서 마음에 드는 상품을 이 날짜에 기록해 두세요. 링크는 새 창에서 열려요 · 결제 후 돌아와 예약완료 체크하세요.
      </p>

      {searchLinks.length > 0 ? (
        <AffiliateInline links={searchLinks} label={`${city} 숙소·렌터카·투어 제휴 검색`} />
      ) : (
        <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
          {city ? `${city}는 ` : "이 여행지는 "}아직 제휴 검색 링크가 준비되지 않았어요. 찾은 상품 링크를 아래에 직접 붙여넣어 골라놓을 수 있어요.
        </p>
      )}

      {picks.length > 0 && (
        <ul className="mt-3 space-y-2">
          {picks.map((p) => (
            <li key={p.id} className="rounded-xl border border-[var(--line)] p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex min-h-6 items-center rounded-full border border-[var(--line)] px-2 text-[11px] font-bold">
                  {pickCategoryLabel(p.category)}
                </span>
                <a
                  href={p.url}
                  target="_blank"
                  rel="sponsored nofollow noopener noreferrer"
                  className="inline-flex min-h-11 min-w-0 grow basis-0 items-center font-bold underline decoration-[var(--coral)] decoration-2 underline-offset-4"
                >
                  <span className="min-w-0 break-words">{p.label}</span>
                  <span aria-hidden className="ml-1 shrink-0">↗</span>
                </a>
                <button
                  type="button"
                  aria-pressed={p.status === "booked"}
                  className={`chip min-h-11 ${p.status === "booked" ? "chip-active" : ""}`}
                  onClick={() => update((d) => { togglePickStatus(d, p.id); })}
                >
                  {PICK_STATUS_LABEL[p.status]}
                </button>
                <button
                  type="button"
                  className="min-h-11 px-1 text-xs text-red-700 underline"
                  onClick={() => { if (window.confirm("이 골라놓기를 삭제할까요?")) update((d) => { removePick(d, p.id); }); }}
                >
                  삭제
                </button>
              </div>
              {(p.memo || p.createdAt) && (
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                  {p.memo}
                  {p.memo && p.createdAt ? " · " : ""}
                  {p.createdAt ? `${p.createdAt} 기록` : ""}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 grid gap-2 md:grid-cols-[7rem_1fr]">
        <label className="text-xs">
          <span className="label">종류</span>
          <select
            className="input mt-1"
            value={category}
            onChange={(e) => setCategory(e.target.value as PickCategory)}
            aria-label="골라놓기 종류"
          >
            {PICK_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          <span className="label">상품 이름</span>
          <input
            className="input mt-1"
            value={label}
            placeholder="예: 보코 멜버른 센트럴 2박"
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <label className="text-xs md:col-span-2">
          <span className="label">상품 링크</span>
          <input
            className="input mt-1"
            value={url}
            placeholder="검색해서 찾은 상품 주소를 붙여넣으세요"
            spellCheck={false}
            inputMode="url"
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        <label className="text-xs md:col-span-2">
          <span className="label">메모 (선택)</span>
          <input
            className="input mt-1"
            value={memo}
            placeholder="예: 취소 무료, 조식 포함"
            onChange={(e) => setMemo(e.target.value)}
          />
        </label>
      </div>
      {error && (
        <p className="mt-2 text-xs font-bold text-red-700" role="alert">{error}</p>
      )}
      <button type="button" className="btn-ghost mt-2 min-h-11 text-sm" onClick={submit}>
        + 이 날짜에 골라놓기
      </button>
    </section>
  );
}
