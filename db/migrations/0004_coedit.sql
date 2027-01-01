-- travel_project 공동 편집 (UX 9차, 2027-01-01)
-- Google 계정 지정 초대: 소유자가 이메일로 초대 → 초대받은 계정이 수락하면 편집자.
-- 배포 워크플로는 마이그레이션을 자동 적용하지 않으므로, 서버 코드(lib/server/members.ts)도
-- 같은 스키마를 CREATE TABLE IF NOT EXISTS 로 보장한다. 이 파일은 기록·수동 적용용.
-- 적용: npm run db:migrate:remote

CREATE TABLE IF NOT EXISTS tp_trip_members (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES tp_trips(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,                       -- 초대받은 Google 계정 이메일(소문자 정규화)
  profile_id  TEXT REFERENCES tp_profiles(id) ON DELETE SET NULL,
  role        TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('editor')),
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'revoked')),
  invited_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  accepted_at TEXT,
  revoked_at  TEXT,
  UNIQUE (trip_id, email)
);
CREATE INDEX IF NOT EXISTS idx_tp_members_trip ON tp_trip_members(trip_id, status);
CREATE INDEX IF NOT EXISTS idx_tp_members_email ON tp_trip_members(email, status);
CREATE INDEX IF NOT EXISTS idx_tp_members_profile ON tp_trip_members(profile_id, status);

-- 동시 편집 충돌 감지용 상태 버전 (저장할 때마다 +1, 낡은 버전 저장은 409)
CREATE TABLE IF NOT EXISTS tp_trip_versions (
  trip_id    TEXT PRIMARY KEY REFERENCES tp_trips(id) ON DELETE CASCADE,
  version    INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
