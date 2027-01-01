"use client";

import { useEffect, useRef, useState } from "react";
import type { TripState } from "@/lib/types";
import ShareTab, { type ShareState } from "@/components/planner/ShareTab";
import InfographicStudio from "@/components/InfographicStudio";
import ExportButtons from "@/components/ExportButtons";
import { buildShareView } from "@/lib/share";

interface Props {
  open: boolean;
  onClose: () => void;
  tripId: string;
  tripSlug: string;
  share: ShareState;
  onChange: (next: ShareState) => void;
  state: TripState;
  update: (mutator: (draft: TripState) => void) => void;
  role?: "owner" | "editor";
}

/** 공유 모달 — 여행 전체 공유 ON/OFF + 링크 복사 + 개인정보 자동 숨김 안내 + 동선 지도 이미지로 저장 */
export default function ShareModal({ open, onClose, tripId, tripSlug, share, onChange, state, update, role = "owner" }: Props) {
  const [showImage, setShowImage] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setShowImage(false);
      return;
    }
    // 열리면 포커스를 모달 안으로, 닫히면 열었던 버튼으로 돌려준다
    const opener = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      dialogRef.current?.querySelector<HTMLButtonElement>('[data-testid="share-close"]')?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = [...dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex="-1"])',
      )].filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      opener?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="여행 공유"
      data-testid="share-modal"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className="w-full max-w-3xl rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-4 shadow-2xl md:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-serif text-2xl font-extrabold tracking-tight">공유</h2>
          <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={onClose} data-testid="share-close">
            닫기
          </button>
        </div>

        <ShareTab tripId={tripId} tripSlug={tripSlug} share={share} onChange={onChange} tripTitle={state.trip.title} role={role} />

        <section className="card mt-4 p-4 md:p-5">
          <h3 className="font-serif text-xl font-extrabold">오프라인·인쇄용 일정</h3>
          <p className="mb-3 mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
            비행기 모드나 현지에서 데이터가 없을 때를 위해 파일로 저장해 두세요. 인쇄용 파일은 열어 인쇄하거나 PDF로 저장할 수 있어요. 예약번호·개인 메모·지출 내역은 들어가지 않아요.
          </p>
          <ExportButtons view={buildShareView(state)} />
        </section>

        <section className="card mt-4 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl font-extrabold">동선 지도 이미지로 저장</h3>
              <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
                여행 동선을 카드 이미지(PNG)로 저장해 공유할 수 있어요. 예약번호·지출 금액은 들어가지 않아요.
              </p>
            </div>
            <button type="button" className="btn-ghost text-sm" onClick={() => setShowImage((v) => !v)} data-testid="share-image-toggle" aria-expanded={showImage}>
              {showImage ? "접기" : "동선 지도 열기"}
            </button>
          </div>
          {showImage ? (
            <div className="mt-4" data-testid="share-infographic">
              <InfographicStudio state={state} update={update} />
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
