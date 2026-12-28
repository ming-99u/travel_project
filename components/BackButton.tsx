"use client";

/** 뒤로가기 — 히스토리가 있으면 이전 화면으로, 직접 진입했으면 fallback으로. */
export default function BackButton({ fallback = "/", label = "뒤로" }: { fallback?: string; label?: string }) {
  return (
    <button
      type="button"
      className="back-btn"
      aria-label={`${label} 가기`}
      onClick={() => {
        if (window.history.length > 1) window.history.back();
        else window.location.href = fallback;
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      <span>{label}</span>
    </button>
  );
}
