"use client";

import { useState } from "react";

export default function CopyButton({ text, label = "링크 복사", className = "btn-ghost text-sm" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone("복사했어요");
    } catch {
      setDone("복사 실패 — 주소를 길게 눌러 복사해 주세요");
    }
    setTimeout(() => setDone(""), 2200);
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" className={className} onClick={() => void copy()} data-testid="copy-share-link">
        {label}
      </button>
      {done ? <span className="text-xs text-emerald-800" role="status">{done}</span> : null}
    </span>
  );
}
