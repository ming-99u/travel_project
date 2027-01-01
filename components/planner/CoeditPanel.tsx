"use client";

import { useCallback, useEffect, useState } from "react";

interface Member {
  id: string;
  email: string;
  displayName: string;
  status: "pending" | "active" | "revoked";
  isMine?: boolean;
}

interface Props {
  tripId: string;
  role: "owner" | "editor";
}

/** 공동 편집 — 소유자가 Google 계정 이메일로 초대, 초대받은 사람이 내 여행에서 수락 */
export default function CoeditPanel({ tripId, role }: Props) {
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/members`);
      const data = (await res.json()) as { ok: boolean; members?: Member[] };
      if (data.ok && data.members) setMembers(data.members);
    } catch {
      /* 목록 실패는 조용히 */
    }
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = email.trim().toLowerCase();
    if (!target) return;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/members`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: target }),
      });
      const data = (await res.json()) as { ok: boolean; alreadyActive?: boolean; error?: string };
      if (data.ok) {
        setEmail("");
        setMsg(data.alreadyActive ? "이미 함께 편집 중인 계정이에요." : `${target} 계정으로 초대했어요. 상대가 그 Google 계정으로 로그인해 내 여행에서 수락하면 편집할 수 있어요.`);
        await load();
      } else {
        setError(data.error === "invalid_email" ? "이메일 형식을 확인해 주세요." : data.error === "invite_self" ? "내 계정은 초대할 수 없어요." : "초대하지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    } catch {
      setError("네트워크 오류로 초대하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (m: Member) => {
    const label = role === "owner" ? `${m.email || m.displayName} 님의 편집 권한을 회수할까요?` : "이 여행 공동 편집에서 나갈까요?";
    if (!window.confirm(label)) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/members?memberId=${encodeURIComponent(m.id)}`, { method: "DELETE" });
      if (res.ok) {
        setMsg(role === "owner" ? "편집 권한을 회수했어요." : "공동 편집에서 나갔어요.");
        await load();
        if (role !== "owner") window.location.href = "/app";
      } else setError("처리하지 못했어요.");
    } catch {
      setError("네트워크 오류로 처리하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-4 md:p-5" data-testid="coedit-panel">
      <h3 className="font-serif text-xl font-extrabold">함께 편집하기</h3>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
        {role === "owner"
          ? "동행의 Google 계정 이메일로 초대하면, 수락한 뒤 일정·장소·비용을 함께 고칠 수 있어요. 예약번호와 개인 메모는 소유자인 나만 봐요."
          : "이 여행을 함께 편집 중이에요. 일정·장소·비용을 고칠 수 있고, 예약번호와 소유자 개인 메모는 보이지 않아요."}
      </p>

      {role === "owner" ? (
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={invite}>
          <label className="min-w-0 grow">
            <span className="sr-only">초대할 Google 계정 이메일</span>
            <input
              type="email"
              className="input w-full"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="동행 Google 계정 이메일"
              autoComplete="email"
              data-testid="coedit-email"
            />
          </label>
          <button type="submit" className="btn-primary text-sm" disabled={busy || !email.trim()} data-testid="coedit-invite">
            {busy ? "초대 중…" : "편집 초대"}
          </button>
        </form>
      ) : null}

      {members.length > 0 ? (
        <ul className="mt-3 divide-y divide-[var(--line)]" data-testid="coedit-members">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <span className="min-w-0 grow truncate">
                <b>{m.displayName || m.email || "편집자"}</b>
                {m.displayName && m.email ? <span style={{ color: "var(--muted)" }}> · {m.email}</span> : null}
              </span>
              <span className="rounded-full bg-[var(--paper)] px-2.5 py-1 text-xs font-bold" style={{ color: "var(--muted)" }}>
                {m.status === "active" ? "편집 중" : "수락 대기"}
              </span>
              {role === "owner" || m.isMine ? (
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline"
                  disabled={busy}
                  onClick={() => void revoke(m)}
                  data-testid={`coedit-revoke-${m.id}`}
                >
                  {role === "owner" ? "회수" : "나가기"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>아직 함께 편집하는 사람이 없어요.</p>
      )}
      {msg ? <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900" role="status">{msg}</p> : null}
      {error ? <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">{error}</p> : null}
    </section>
  );
}
