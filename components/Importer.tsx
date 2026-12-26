"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImportError, parsePlannerInput, type ImportReport } from "@/lib/importer";
import type { TripState } from "@/lib/types";
import { longDate } from "@/lib/format";

interface Preview {
  state: TripState;
  report: ImportReport;
  fileName: string;
}

export default function Importer() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");

  const runParse = (text: string, fileName: string) => {
    setError("");
    try {
      const { state, report } = parsePlannerInput(text);
      setPreview({ state, report, fileName });
    } catch (e) {
      setPreview(null);
      setError(e instanceof ImportError ? e.message : "파일을 읽지 못했어요. 플래너 HTML 파일인지 확인해 주세요.");
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setPreview(null);
    setError("");
    try {
      if (file.size > 2_000_000) throw new ImportError("파일이 너무 커요(2MB 이하만 불러올 수 있어요).");
      const text = await file.text();
      runParse(text, file.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "파일을 읽지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const onPaste = () => {
    if (!pasteText.trim()) {
      setError("붙여넣은 내용이 비어 있어요.");
      return;
    }
    runParse(pasteText, "붙여넣은 JSON");
  };

  const onSave = async () => {
    if (!preview) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ template: "import", state: preview.state }),
      });
      const data = (await res.json()) as { ok: boolean; id?: string };
      if (data.ok && data.id) {
        router.push(`/app/trips/${data.id}`);
        return;
      }
      throw new Error("server_save_failed");
    } catch {
      try {
        window.localStorage.setItem(`travel-project:trip:${preview.state.trip.id}`, JSON.stringify(preview.state));
        router.push(`/app/trips/${preview.state.trip.id}`);
      } catch {
        setError("저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    } finally {
      setBusy(false);
    }
  };

  const r = preview?.report;
  const s = preview?.state;

  return (
    <section id="import" className="card overflow-hidden">
      <div className="border-b border-[var(--line)] bg-[var(--paper)] px-5 py-4">
        <h2 className="font-serif text-2xl font-extrabold">내 플래너 파일 불러오기</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          기존 여행 플래너 HTML 파일의 <code>state</code> 데이터를 브라우저에서만 읽어요(파일을 서버로 보내지 않아요). 민감정보 의심 문자열은 자동으로 <b>•••</b> 로 지운 뒤 미리보기를 보여 줘요.
        </p>
      </div>

      <div className="px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".html,.htm,.json"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
            aria-label="플래너 파일 선택"
          />
          <button type="button" className="btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? "읽는 중…" : "HTML · JSON 파일 선택"}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setPasteOpen((v) => !v)}>
            {pasteOpen ? "붙여넣기 닫기" : "JSON 붙여넣기"}
          </button>
          <span className="text-xs" style={{ color: "var(--muted)" }}>HTML 은 최대 2MB · 플래너의 JS·CSS 는 실행하지 않아요</span>
        </div>

        {pasteOpen ? (
          <div className="mt-3">
            <textarea
              className="input min-h-28 font-mono text-xs"
              placeholder='프로토타입의 "JSON 복사" 내용을 여기에 붙여넣고 아래 버튼을 누르세요'
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <button type="button" className="btn-ghost mt-2 text-sm" onClick={onPaste}>미리보기 만들기</button>
          </div>
        ) : null}

        {error ? (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</p>
        ) : null}

        {preview && s && r ? (
          <div className="mt-5 space-y-4" data-testid="import-preview">
            <div className="rounded-2xl border border-[var(--line)] p-4">
              <p className="text-xs font-bold" style={{ color: "var(--coral)" }}>미리보기 · {preview.fileName}</p>
              <h3 className="mt-1 font-serif text-2xl font-extrabold">{s.trip.title}</h3>
              <p className="text-sm" style={{ color: "var(--muted)" }}>
                {longDate(s.trip.startDate)} ~ {longDate(s.trip.endDate)} · {s.trip.subtitle}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {[
                  ["일정", `${r.counts.days}일`],
                  ["일정 항목", `${r.counts.items}개`],
                  ["팁", `${r.counts.tips}개`],
                  ["예약", `${r.counts.bookings}건`],
                  ["체크리스트", `${r.counts.checklists}묶음 ${r.counts.checklistItems}항목`],
                  ["예산", `${r.counts.budget}항목`],
                  ["숙소", `${r.counts.stays}곳`],
                  ["공식 링크", `${r.counts.sources}개`],
                  ["지출", `${r.counts.expenses}건`],
                  ["파생 구간 카드", `${r.derived.segments}장`],
                  ["파생 이동수단", `${r.derived.transfers}개`],
                  ["파생 항공 카드", `${r.derived.flights}장`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-[var(--paper)] px-3 py-2">
                    <p className="text-[11px]" style={{ color: "var(--muted)" }}>{k}</p>
                    <p className="text-sm font-extrabold">{v}</p>
                  </div>
                ))}
              </div>

              {r.totalRedacted > 0 ? (
                <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <b>민감정보 의심 {r.totalRedacted}곳을 지웠어요</b>
                  <ul className="mt-1 list-disc pl-4">
                    {r.redactions.slice(0, 6).map((rd) => (
                      <li key={rd.path}>{rd.path} — {rd.kinds.join(", ")} {rd.count}곳</li>
                    ))}
                    {r.redactions.length > 6 ? <li>… 외 {r.redactions.length - 6}개 항목</li> : null}
                  </ul>
                </div>
              ) : (
                <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>민감정보 의심 문자열은 발견되지 않았어요.</p>
              )}

              {r.warnings.length > 0 ? (
                <ul className="mt-2 space-y-1 text-xs" style={{ color: "var(--muted)" }}>
                  {r.warnings.map((w) => (
                    <li key={w}>· {w}</li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {s.days.slice(0, 8).map((d) => (
                  <span key={d.id} className="rounded-full bg-[var(--paper)] px-2.5 py-1 text-xs">
                    {d.no}일차 {d.date.slice(5)} · {d.title}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" className="btn-primary" disabled={busy} onClick={() => void onSave()}>내 여행으로 저장하고 플래너 열기</button>
                <button type="button" className="btn-ghost" onClick={() => { setPreview(null); if (fileRef.current) fileRef.current.value = ""; }}>취소</button>
                <span className="text-xs" style={{ color: "var(--muted)" }}>저장 위치: 내 여행(D1) — 게스트 세션 쿠키 기준</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
