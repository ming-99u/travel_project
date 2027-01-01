/** 공동 편집 멤버·버전 저장소 (UX 9차). 라우트 핸들러에서만 import 한다.
 * 마이그레이션(0004)이 원격 D1에 아직 없어도 동작하도록 스키마를 보장한다.
 * 스키마 보장이 실패하면 소유자 흐름은 그대로 두고 멤버 기능만 비활성으로 본다. */
import type { D1Database } from "@/lib/db";
import { normalizeEmail, type MemberStatus, type TripRole } from "@/lib/coedit";
import { getTripRow, newId, type Profile, type TripRow } from "@/lib/server/store";

let schemaReady: Promise<boolean> | null = null;

export function ensureCoeditSchema(db: D1Database): Promise<boolean> {
  if (!schemaReady) {
    schemaReady = (async () => {
      try {
        await db.batch([
          db.prepare(
            `CREATE TABLE IF NOT EXISTS tp_trip_members (
              id TEXT PRIMARY KEY,
              trip_id TEXT NOT NULL REFERENCES tp_trips(id) ON DELETE CASCADE,
              email TEXT NOT NULL,
              profile_id TEXT REFERENCES tp_profiles(id) ON DELETE SET NULL,
              role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('editor')),
              status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','revoked')),
              invited_by TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              accepted_at TEXT,
              revoked_at TEXT,
              UNIQUE (trip_id, email)
            )`,
          ),
          db.prepare("CREATE INDEX IF NOT EXISTS idx_tp_members_trip ON tp_trip_members(trip_id, status)"),
          db.prepare("CREATE INDEX IF NOT EXISTS idx_tp_members_email ON tp_trip_members(email, status)"),
          db.prepare("CREATE INDEX IF NOT EXISTS idx_tp_members_profile ON tp_trip_members(profile_id, status)"),
          db.prepare(
            `CREATE TABLE IF NOT EXISTS tp_trip_versions (
              trip_id TEXT PRIMARY KEY REFERENCES tp_trips(id) ON DELETE CASCADE,
              version INTEGER NOT NULL DEFAULT 1,
              updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            )`,
          ),
        ]);
        return true;
      } catch {
        schemaReady = null;
        return false;
      }
    })();
  }
  return schemaReady;
}

export interface TripAccess {
  row: TripRow;
  role: TripRole;
}

/** 소유자이거나 수락한 편집자면 접근 허용. 그 외(비멤버·대기·회수)는 null. */
export async function getTripAccess(db: D1Database, tripId: string, profile: Profile): Promise<TripAccess | null> {
  const row = await getTripRow(db, tripId);
  if (!row) return null;
  if (row.owner_id === profile.id) return { row, role: "owner" };
  if (!(await ensureCoeditSchema(db))) return null;
  try {
    const email = normalizeEmail(profile.email);
    const member = await db
      .prepare(
        "SELECT id FROM tp_trip_members WHERE trip_id = ? AND status = 'active' AND (profile_id = ? OR (email = ? AND ? <> ''))",
      )
      .bind(tripId, profile.id, email, email)
      .first();
    return member ? { row, role: "editor" } : null;
  } catch {
    return null;
  }
}

export interface MemberView {
  id: string;
  email: string;
  displayName: string;
  status: MemberStatus;
  createdAt: string;
  acceptedAt: string | null;
}

export async function listMembers(db: D1Database, tripId: string): Promise<MemberView[]> {
  if (!(await ensureCoeditSchema(db))) return [];
  const res = await db
    .prepare(
      `SELECT m.id, m.email, m.status, m.created_at, m.accepted_at, p.display_name
       FROM tp_trip_members m LEFT JOIN tp_profiles p ON p.id = m.profile_id
       WHERE m.trip_id = ? AND m.status <> 'revoked' ORDER BY m.created_at`,
    )
    .bind(tripId)
    .all();
  return (res.results ?? []).map((r) => ({
    id: String(r.id),
    email: String(r.email),
    displayName: String(r.display_name ?? ""),
    status: String(r.status) as MemberStatus,
    createdAt: String(r.created_at ?? ""),
    acceptedAt: (r.accepted_at as string | null) ?? null,
  }));
}

export type InviteResult =
  | { ok: true; member: MemberView; alreadyActive: boolean }
  | { ok: false; error: string };

export async function inviteMember(db: D1Database, row: TripRow, owner: Profile, rawEmail: string): Promise<InviteResult> {
  const email = normalizeEmail(rawEmail);
  if (email && email === normalizeEmail(owner.email)) return { ok: false, error: "invite_self" };
  if (!(await ensureCoeditSchema(db))) return { ok: false, error: "members_unavailable" };
  const existing = (await db
    .prepare("SELECT id, status FROM tp_trip_members WHERE trip_id = ? AND email = ?")
    .bind(row.id, email)
    .first()) as { id: string; status: string } | null;
  if (existing?.status === "active") {
    const members = await listMembers(db, row.id);
    const member = members.find((m) => m.id === existing.id);
    if (member) return { ok: true, member, alreadyActive: true };
  }
  const id = existing?.id ?? newId("mb");
  if (existing) {
    await db
      .prepare(
        "UPDATE tp_trip_members SET status = 'pending', profile_id = NULL, invited_by = ?, accepted_at = NULL, revoked_at = NULL, created_at = datetime('now') WHERE id = ?",
      )
      .bind(owner.id, id)
      .run();
  } else {
    await db
      .prepare("INSERT INTO tp_trip_members (id, trip_id, email, invited_by) VALUES (?, ?, ?, ?)")
      .bind(id, row.id, email, owner.id)
      .run();
  }
  const members = await listMembers(db, row.id);
  const member = members.find((m) => m.id === id);
  if (!member) return { ok: false, error: "invite_failed" };
  return { ok: true, member, alreadyActive: false };
}

/** 소유자가 회수하거나, 편집자 본인이 나가기. */
export async function revokeMember(db: D1Database, tripId: string, memberId: string): Promise<boolean> {
  if (!(await ensureCoeditSchema(db))) return false;
  const res = await db
    .prepare("UPDATE tp_trip_members SET status = 'revoked', revoked_at = datetime('now') WHERE id = ? AND trip_id = ? AND status <> 'revoked'")
    .bind(memberId, tripId)
    .run();
  return Boolean((res as { meta?: { changes?: number } }).meta?.changes);
}

export interface PendingInvite {
  id: string;
  tripId: string;
  tripTitle: string;
  ownerName: string;
  createdAt: string;
}

export async function listPendingInvites(db: D1Database, profile: Profile): Promise<PendingInvite[]> {
  const email = normalizeEmail(profile.email);
  if (!email || !(await ensureCoeditSchema(db))) return [];
  const res = await db
    .prepare(
      `SELECT m.id, m.trip_id, m.created_at, t.title AS trip_title, p.display_name AS owner_name
       FROM tp_trip_members m
       JOIN tp_trips t ON t.id = m.trip_id
       LEFT JOIN tp_profiles p ON p.id = t.owner_id
       WHERE m.email = ? AND m.status = 'pending' ORDER BY m.created_at DESC`,
    )
    .bind(email)
    .all();
  return (res.results ?? []).map((r) => ({
    id: String(r.id),
    tripId: String(r.trip_id),
    tripTitle: String(r.trip_title ?? ""),
    ownerName: String(r.owner_name ?? ""),
    createdAt: String(r.created_at ?? ""),
  }));
}

export async function respondInvite(
  db: D1Database,
  profile: Profile,
  inviteId: string,
  accept: boolean,
): Promise<{ ok: true; tripId: string; status: MemberStatus } | { ok: false; error: string }> {
  const email = normalizeEmail(profile.email);
  if (!email) return { ok: false, error: "email_required" };
  if (!(await ensureCoeditSchema(db))) return { ok: false, error: "members_unavailable" };
  const row = (await db
    .prepare("SELECT id, trip_id, email, status FROM tp_trip_members WHERE id = ?")
    .bind(inviteId)
    .first()) as { id: string; trip_id: string; email: string; status: string } | null;
  if (!row || row.status !== "pending") return { ok: false, error: "invite_not_found" };
  if (normalizeEmail(row.email) !== email) return { ok: false, error: "invite_email_mismatch" };
  if (accept) {
    await db
      .prepare("UPDATE tp_trip_members SET status = 'active', profile_id = ?, accepted_at = datetime('now') WHERE id = ?")
      .bind(profile.id, inviteId)
      .run();
    return { ok: true, tripId: row.trip_id, status: "active" };
  }
  await db
    .prepare("UPDATE tp_trip_members SET status = 'revoked', revoked_at = datetime('now') WHERE id = ?")
    .bind(inviteId)
    .run();
  return { ok: true, tripId: row.trip_id, status: "revoked" };
}

/** 편집자로 참여 중인 여행 id 목록 (내 여행 목록 합치기용) */
export async function listEditorTripIds(db: D1Database, profile: Profile): Promise<string[]> {
  if (!(await ensureCoeditSchema(db))) return [];
  try {
    const email = normalizeEmail(profile.email);
    const res = await db
      .prepare(
        "SELECT trip_id FROM tp_trip_members WHERE status = 'active' AND (profile_id = ? OR (email = ? AND ? <> ''))",
      )
      .bind(profile.id, email, email)
      .all();
    return (res.results ?? []).map((r) => String(r.trip_id));
  } catch {
    return [];
  }
}

// ── 상태 버전 (동시 편집 충돌) ─────────────────────────────────────────────

export async function getTripVersion(db: D1Database, tripId: string): Promise<number> {
  if (!(await ensureCoeditSchema(db))) return 1;
  try {
    const row = (await db.prepare("SELECT version FROM tp_trip_versions WHERE trip_id = ?").bind(tripId).first()) as {
      version: number;
    } | null;
    return row ? Number(row.version) || 1 : 1;
  } catch {
    return 1;
  }
}

export async function bumpTripVersion(db: D1Database, tripId: string): Promise<number> {
  if (!(await ensureCoeditSchema(db))) return 1;
  try {
    await db
      .prepare(
        `INSERT INTO tp_trip_versions (trip_id, version) VALUES (?, 2)
         ON CONFLICT(trip_id) DO UPDATE SET version = version + 1, updated_at = datetime('now')`,
      )
      .bind(tripId)
      .run();
    return await getTripVersion(db, tripId);
  } catch {
    return 1;
  }
}
