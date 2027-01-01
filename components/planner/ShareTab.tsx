"use client";

import { useState } from "react";
import CoeditPanel from "@/components/planner/CoeditPanel";

export interface ShareState {
  enabled: boolean;
  token: string | null;
  path: string | null;
}

interface Props {
  tripId: string;
  share: ShareState;
  onChange: (next: ShareState) => void;
  tripSlug: string;
  tripTitle?: string;
  role?: "owner" | "editor";
}

/** 여행 전체 공유 — 개인정보 자동 제외 읽기 전용 링크(/s/<token>) ON/OFF + 복사 */
export default function ShareTab({ tripId, share, onChange, tripSlug, tripTitle, role = "owner" }: Props) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");

  const origin = typeof window !== "undefined" ? window.location.origin : "https://travel.mmiinngg.com";
  const url = share.token ? `${origin}/s/${share.token}` : "";

  const toggle = async (enabled: boolean) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/share`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      const data = (await res.json()) as { ok: boolean; enabled?: boolean; token?: string | null; path?: string | null };
      if (data.ok) onChange({ enabled: Boolean(data.enabled), token: data.token ?? null, path: data.path ?? null });
      else setError("공유 설정을 바꾸지 못했어요.");
    } catch {
      setError("네트워크 오류로 공유 설정을 바꾸지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  if (role !== "owner") {
    return (
      <div className="space-y-4" data-testid="share-tab">
        <CoeditPanel tripId={tripId} role={role} />
      </div>
    );
  }
  const inviteText = `${tripTitle ? `“${tripTitle}” ` : ""}여행 계획을 함께 봐요. 일정·동선·숙소를 한 페이지로 정리했어요 (읽기 전용이라 계획은 바뀌지 않아요).\n${url}`;
  const nativeShare = async () => {
    try {
      await navigator.share({ title: tripTitle || "트래블모아 여행 계획", text: inviteText, url });
    } catch {
      /* 사용자가 취소하면 그대로 둔다 */
    }
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("복사 실패 — 주소를 길게 눌러 복사해 주세요");
    }
  };

  return (
    <div className="space-y-4" data-testid="share-tab">
      <CoeditPanel tripId={tripId} role={role} />
      <section className="card p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-extrabold">여행 전체 공유</h3>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              동행에게 초대 문구와 함께 보내면 한 페이지로 정리된 여행 전체를 읽기 전용으로 봐요. 상대가 계획을 바꾸지는 못해요. 예약번호·이메일·전화번호·개인 메모는 자동으로 빠지고, 남은 문장에서도 이메일·전화·예약번호 형태는 <b>•••</b>로 가려요.
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${share.enabled ? "bg-emerald-100 text-emerald-900" : "bg-[var(--paper)] text-[var(--muted)]"}`} data-testid="share-status">
            {share.enabled ? "공유 중" : "공유 꺼짐"}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {share.enabled ? (
            <button type="button" className="btn-ghost text-sm" disabled={busy} onClick={() => void toggle(false)} data-testid="share-toggle">공유 끄기</button>
          ) : (
            <button type="button" className="btn-primary text-sm" disabled={busy} onClick={() => void toggle(true)} data-testid="share-toggle">공유 링크 만들기</button>
          )}
          {share.enabled && url ? (
            <>
              <a className="btn-primary text-sm" href={share.path ?? "#"} target="_blank" rel="noopener noreferrer" data-testid="share-open">
                공유 페이지 열기 ↗
              </a>
              <button type="button" className="btn-ghost text-sm" onClick={() => void copy(url, "공유 링크를 복사했어요")} data-testid="share-copy">
                링크 복사
              </button>
              <button type="button" className="btn-ghost text-sm" onClick={() => void copy(inviteText, "초대 문구를 복사했어요. 메신저에 붙여넣어 보내세요")} data-testid="share-invite-copy">
                초대 문구 복사
              </button>
              {typeof navigator !== "undefined" && "share" in navigator ? (
                <button type="button" className="btn-ghost text-sm" onClick={() => void nativeShare()} data-testid="share-native">
                  앱으로 보내기
                </button>
              ) : null}
            </>
          ) : null}
          {copied ? <span className="text-xs text-emerald-800" role="status">{copied}</span> : null}
        </div>

        {share.token ? (
          <div className="mt-3 rounded-xl bg-[var(--paper)] px-3 py-2 text-sm">
            <p className="text-xs font-bold" style={{ color: "var(--muted)" }}>공유 주소 (공유를 꺼도 주소는 그대로 다시 쓸 수 있어요)</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <code className="break-all text-xs" data-testid="share-url">{url}</code>
              {!share.enabled ? (
                <button type="button" className="btn-ghost px-3.5 text-[13px]" onClick={() => void copy(url, "공유 링크를 복사했어요")}>링크 복사</button>
              ) : null}
            </div>
          </div>
        ) : null}
        {error ? <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">{error}</p> : null}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-4">
          <h3 className="label">공유 페이지에 들어가는 것</h3>
          <ul className="mt-2 space-y-1 text-sm">
            <li>✓ 여행 제목 · 기간 · 한 줄 소개</li>
            <li>✓ 일차별 타임라인과 공개로 표시한 일정 항목</li>
            <li>✓ 숙소(공개 별칭만) · 예약 이름과 날짜, 상태</li>
            <li>✓ 구간·이동 동선 지도(OpenStreetMap)와 항공 요약</li>
            <li>✓ 공개로 표시한 체크리스트 항목</li>
            <li>✓ 비용은 <b>합계와 1인당 금액만</b></li>
            <li>✓ 이 여행의 공개 블로그 글 목록</li>
          </ul>
        </section>
        <section className="card p-4">
          <h3 className="label">자동으로 빠지는 것 (개인정보 보호)</h3>
          <ul className="mt-2 space-y-1 text-sm">
            <li>✕ 예약번호 · PNR · 확인번호 · 탑승객 영문명 · 전화번호 · 체크인 코드</li>
            <li>✕ 개인 메모 (여행 자유 메모, 일정 비공개 메모, 숙소 비공개 이름·메모)</li>
            <li>✕ 예약 비밀 메모, 예산 참고 메모</li>
            <li>✕ 지출 내역의 개별 행 · 결제자 이름 · 정산 금액</li>
            <li>✕ 공개로 표시하지 않은 체크리스트 항목과 팁</li>
            <li>✕ 프로필 이메일</li>
            <li>◦ 남은 문장 안의 이메일·전화번호·예약번호·카드번호 형태도 자동 <b>•••</b> 마스킹</li>
          </ul>
        </section>
      </div>

      <section className="card p-4">
        <h3 className="label">여행기 글마다 따로 주는 주소</h3>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          여행 전체 공유와 별개로, 이 여행에서 쓴 글은 글마다 주소가 따로 있어요: <code>/blog/{tripSlug}/&lt;글 주소&gt;</code>. [여행기] 탭에서 쓰고 공개하면 바로 링크가 생겨요.
        </p>
      </section>
    </div>
  );
}
