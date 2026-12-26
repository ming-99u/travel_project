-- travel_project V2 고도화 스키마 (Cloudflare D1 / SQLite)
-- 목적: 게스트-퍼스트 프로필, D1 실제 저장(여행 문서 + 안(Option)), 여행별 블로그 글,
--       예약 민감정보 분리 저장, 공개 링크(share token), 위치 검색 캐시.
-- 주의: 0001_init.sql 의 기존 32개 테이블(공개 스냅샷·인포그래픽 모델용 DDL)은 그대로 두고,
--       V2 앱이 실제로 쓰는 테이블은 tp_ 접두사로 추가한다.

PRAGMA foreign_keys = ON;

-- 1) 프로필 — 비밀번호 없는 게스트 세션(쿠키 tp_uid) + 선택적 핸들/이메일 식별 -----------
CREATE TABLE IF NOT EXISTS tp_profiles (
  id           TEXT PRIMARY KEY,
  handle       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL DEFAULT '',
  email        TEXT,                              -- 비공개 식별용. 공개 페이지·공유 페이지에 절대 내보내지 않는다
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2) 여행 — 활성 안(option)의 TripState 문서(state_json)를 보관 ----------------------------
CREATE TABLE IF NOT EXISTS tp_trips (
  id            TEXT PRIMARY KEY,
  owner_id      TEXT NOT NULL REFERENCES tp_profiles(id) ON DELETE CASCADE,
  slug          TEXT NOT NULL UNIQUE,             -- /blog/<slug>/<postSlug>
  title         TEXT NOT NULL,
  start_date    TEXT NOT NULL,
  end_date      TEXT NOT NULL,
  currency      TEXT NOT NULL DEFAULT 'KRW',
  state_json    TEXT NOT NULL,                    -- 활성 안의 전체 여행 상태(TripState)
  share_token   TEXT UNIQUE,                      -- /s/<shareToken>
  share_enabled INTEGER NOT NULL DEFAULT 0 CHECK (share_enabled IN (0, 1)),
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tp_trips_owner ON tp_trips(owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_tp_trips_share ON tp_trips(share_token);

-- 3) 안(Option) — 복제/비교/전환. 활성 안의 내용은 tp_trips.state_json 과 이중 보관 ----------
CREATE TABLE IF NOT EXISTS tp_trip_options (
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES tp_trips(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  is_active  INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  state_json TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tp_options_trip ON tp_trip_options(trip_id, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tp_options_one_active ON tp_trip_options(trip_id) WHERE is_active = 1;

-- 4) 예약 민감정보 — 공개·공유·일반 목록 응답에서 아예 SELECT 하지 않는다 --------------------
CREATE TABLE IF NOT EXISTS tp_booking_secrets (
  trip_id      TEXT NOT NULL REFERENCES tp_trips(id) ON DELETE CASCADE,
  booking_id   TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (trip_id, booking_id)
);

-- 5) 여행별 블로그 글 — 여행당 무제한, 개별 공개 URL /blog/<tripSlug>/<postSlug> -----------------
CREATE TABLE IF NOT EXISTS tp_posts (
  id                   TEXT PRIMARY KEY,
  trip_id              TEXT NOT NULL REFERENCES tp_trips(id) ON DELETE CASCADE,
  slug                 TEXT NOT NULL,
  title                TEXT NOT NULL,
  excerpt              TEXT NOT NULL DEFAULT '',
  body_md              TEXT NOT NULL DEFAULT '',
  cover_url            TEXT,
  day_no               INTEGER,                   -- 선택: 여행 N일차에 연결
  tags                 TEXT NOT NULL DEFAULT '', -- 쉼표 구분
  status               TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  affiliate_disclosure INTEGER NOT NULL DEFAULT 0 CHECK (affiliate_disclosure IN (0, 1)),
  published_at         TEXT,
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (trip_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_tp_posts_trip ON tp_posts(trip_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_tp_posts_public ON tp_posts(status, published_at DESC);

-- 6) 위치 검색(Nominatim 등) 캐시 — 레이트리밋·외부 호출 절약 --------------------------------
CREATE TABLE IF NOT EXISTS tp_geo_cache (
  cache_key    TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tp_geo_expires ON tp_geo_cache(expires_at);
