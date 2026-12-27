-- travel_project 로그인 베이스 전환 (2026-12-27)
-- Google OAuth 계정 연결 + 관리자 표시 + 여행 공개 범위.
-- 적용: npm run db:migrate:remote (배포 워크플로는 마이그레이션을 자동 적용하지 않는다)

ALTER TABLE tp_profiles ADD COLUMN google_sub TEXT;          -- Google 계정 고유 ID
ALTER TABLE tp_profiles ADD COLUMN avatar_url TEXT;
ALTER TABLE tp_profiles ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1));

CREATE UNIQUE INDEX IF NOT EXISTS idx_tp_profiles_google_sub
  ON tp_profiles(google_sub) WHERE google_sub IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_tp_profiles_email
  ON tp_profiles(email) WHERE email IS NOT NULL AND email <> '';

ALTER TABLE tp_trips ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private'
  CHECK (visibility IN ('private', 'unlisted', 'public'));
ALTER TABLE tp_trips ADD COLUMN is_operator INTEGER NOT NULL DEFAULT 0 CHECK (is_operator IN (0, 1));

CREATE INDEX IF NOT EXISTS idx_tp_trips_public
  ON tp_trips(visibility, is_operator, updated_at DESC);
