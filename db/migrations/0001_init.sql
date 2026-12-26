-- travel_project 1차 MVP 스키마 (Cloudflare D1 / SQLite)
-- 출처: reports/trip-blog-platform-mvp-spec-2026-12-26.md §4.3 DDL
-- 적용: npm run db:migrate:local  또는  npx wrangler d1 migrations apply travel-project-db --remote
-- 주의: booking_secrets 는 공개 빌더(lib/public/build.ts)와 인포그래픽 모델(lib/infographic/model.ts)에서
--       참조하지 않는다. 공개 스냅샷은 화이트리스트 DTO(blog_snapshots.content_json)만 읽는다.

PRAGMA foreign_keys = ON;

-- 1) 사용자 프로필 (Better Auth `user`와 1:1, id = auth user id) ---------------
CREATE TABLE users (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  handle      TEXT NOT NULL COLLATE NOCASE UNIQUE,   -- /@handle  [a-z0-9-]{3,30}
  bio         TEXT,
  avatar_url  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2) 여행 -------------------------------------------------------------------
CREATE TABLE trips (
  id            TEXT PRIMARY KEY,
  owner_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug          TEXT NOT NULL,                        -- 시리즈 slug: /@handle/<country>/<city>/<slug>
  title         TEXT NOT NULL,
  subtitle      TEXT,
  start_date    TEXT NOT NULL,                        -- YYYY-MM-DD
  end_date      TEXT NOT NULL,
  timezone      TEXT NOT NULL DEFAULT 'Asia/Seoul',
  tagline       TEXT,
  note          TEXT,                                 -- 일정 상단 참고문(공개 가능)
  private_memo  TEXT,                                 -- 프로토타입 memo, 절대 공개 금지
  budget_note   TEXT,
  cover_media_id TEXT,                                -- media.id (순환 FK 피하려 FK 생략)
  hero_render_id TEXT,                                -- infographic_renders.id: 블로그 대표 이미지로 쓰는 동선지도
  status        TEXT NOT NULL DEFAULT 'planning'
                CHECK (status IN ('planning','active','past','archived')),
  visibility    TEXT NOT NULL DEFAULT 'private'
                CHECK (visibility IN ('private','unlisted','public')),
  current_publication_version INTEGER NOT NULL DEFAULT 0,
  published_at  TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (owner_id, slug)
);
CREATE INDEX idx_trips_owner ON trips(owner_id);

CREATE TABLE trip_members (                            -- Phase 2 공유 편집, owner는 trips.owner_id
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('editor','viewer')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (trip_id, user_id)
);

-- 2b) 시리즈 계위(국가 > 도시) · 동행 그룹 ----------------------------------------
CREATE TABLE destinations (
  id         TEXT PRIMARY KEY,
  parent_id  TEXT REFERENCES destinations(id) ON DELETE CASCADE,  -- NULL=국가, 값=도시
  kind       TEXT NOT NULL CHECK (kind IN ('country','city')),
  slug       TEXT NOT NULL,                            -- 'italy' / 'rome'
  name       TEXT NOT NULL,                            -- '이탈리아' / '로마'
  country_code TEXT,                                   -- ISO 3166-1 alpha-2 소문자 (도시도 보유)
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (kind, country_code, slug)
);

CREATE TABLE trip_destinations (
  trip_id        TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  destination_id TEXT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  is_primary     INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),  -- URL의 {city} 기준
  sort_order     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (trip_id, destination_id)
);
CREATE UNIQUE INDEX idx_trip_primary_city ON trip_destinations(trip_id) WHERE is_primary = 1;

CREATE TABLE trip_parties (                            -- 하단 '함께하는 기간' 간트바 · 항공 카드 묶음
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,                             -- '부부 2인', '부모님', '일행' (실명 금지)
  start_date TEXT NOT NULL,                             -- 여행 함께하는 첫날 (공항 출발일)
  end_date   TEXT NOT NULL,                             -- 마지막 날 (도착일 포함 가능)
  color      TEXT,                                     -- 간트바 색
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE trip_plans (                              -- 1안/2안 비교
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active  INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_plans_trip ON trip_plans(trip_id, sort_order);
CREATE UNIQUE INDEX idx_plans_one_active ON trip_plans(trip_id) WHERE is_active = 1;

-- 3) 날짜 -------------------------------------------------------------------
CREATE TABLE days (
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  plan_id    TEXT NOT NULL REFERENCES trip_plans(id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  title      TEXT NOT NULL DEFAULT '',
  summary    TEXT,
  route_text TEXT,
  stay_label TEXT,
  food       TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_days_plan ON days(plan_id, sort_order, date);

-- 4) 장소 (Google Place ID 영구 + 좌표·이름은 30일 TTL 캐시) ------------------
CREATE TABLE places (
  id               TEXT PRIMARY KEY,
  google_place_id  TEXT UNIQUE,                        -- 영구 보관 가능(약관 예외)
  source           TEXT NOT NULL DEFAULT 'google' CHECK (source IN ('google','manual')),
  name             TEXT,                               -- google: TTL 캐시 / manual: 사용자 입력
  formatted_address TEXT,                              -- TTL 캐시
  lat              REAL,                               -- TTL 캐시 (최대 30일)
  lng              REAL,                               -- TTL 캐시
  types_json       TEXT,
  fetched_at       TEXT,
  expires_at       TEXT,                               -- fetched_at + 30일. 만료 시 크론이 아래 캐시 컬럼을 NULL 처리
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_places_expires ON places(expires_at) WHERE source = 'google';

-- 4b) 동선 구간(번호 카드) · 구간 간 이동수단 — 인포그래픽 좌/우 패널의 원천 데이터 --------------
CREATE TABLE trip_segments (
  id           TEXT PRIMARY KEY,
  trip_id      TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  sort_order   INTEGER NOT NULL DEFAULT 0,             -- 카드 번호 1..N (숙소 없는 귀국 카드는 kind='return')
  kind         TEXT NOT NULL DEFAULT 'stay' CHECK (kind IN ('stay','return')),
  title        TEXT NOT NULL,                          -- '멜버른', '포트 캠벨', '귀국'
  region_label TEXT,                                   -- '그레이트오션로드' 등 보조 라벨
  start_date   TEXT,
  end_date     TEXT,
  nights       INTEGER NOT NULL DEFAULT 0,
  days_label   TEXT,                                   -- '1~4일차' (비우면 날짜로 자동 계산)
  audience_label TEXT,                                 -- '부부', '부모님', '전원' (실명 금지)
  place_id     TEXT REFERENCES places(id) ON DELETE SET NULL,  -- 지도 핀 좌표 (places 좌표는 30일 TTL 규칙)
  lat_manual   REAL,                                   -- 사용자가 직접 찍은 좌표(수동, 사용자 콘텐츠)
  lng_manual   REAL,
  photo_media_id TEXT,                                 -- 카드 썸네일(선택)
  stay_id      TEXT REFERENCES stays(id) ON DELETE SET NULL,  -- stays에서 자동 생성한 경우 연결
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_segments_trip ON trip_segments(trip_id, sort_order);

CREATE TABLE segment_transfers (                       -- 번호 i → i+1 구간 이동: 색·선 스타일·소요시간 콜아웃
  id             TEXT PRIMARY KEY,
  trip_id        TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  from_segment_id TEXT NOT NULL REFERENCES trip_segments(id) ON DELETE CASCADE,
  to_segment_id   TEXT NOT NULL REFERENCES trip_segments(id) ON DELETE CASCADE,
  mode           TEXT NOT NULL CHECK (mode IN ('train','car','flight','bus','ferry','walk')),
  duration_label TEXT,                                 -- '약 2~2.5시간'
  distance_km    INTEGER,
  note           TEXT,                                 -- '고속열차 + 공항철도'
  sort_order     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_transfers_trip ON segment_transfers(trip_id);

-- 5) 일정 항목 ---------------------------------------------------------------
CREATE TABLE itinerary_items (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_id      TEXT NOT NULL REFERENCES days(id) ON DELETE CASCADE,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  time_label  TEXT,                                    -- '08:00', '오후' 등 자유 문자열
  text        TEXT NOT NULL,                           -- 일정 본문 (공개 기본값)
  note        TEXT,                                    -- 개인 메모 (비공개)
  public_note TEXT,                                    -- 공개 글에 내보낼 메모(선택)
  is_done     INTEGER NOT NULL DEFAULT 0 CHECK (is_done IN (0,1)),
  place_id    TEXT REFERENCES places(id) ON DELETE SET NULL,
  place_hidden INTEGER NOT NULL DEFAULT 0 CHECK (place_hidden IN (0,1)),  -- 프로토타입 place='none'
  is_public   INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0,1)),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_items_day ON itinerary_items(day_id, sort_order);

CREATE TABLE day_tips (
  id          TEXT PRIMARY KEY,
  day_id      TEXT NOT NULL REFERENCES days(id) ON DELETE CASCADE,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  title       TEXT NOT NULL,
  text_private TEXT,                                   -- 팁 원문(기본 비공개)
  public_text TEXT,                                    -- 공개 글에 쓸 팁(선택)
  is_public   INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1))
);
CREATE INDEX idx_tips_day ON day_tips(day_id, sort_order);

CREATE TABLE note_tags (                               -- 프로토타입 tags[] (@사람)
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('item','tip')),
  target_id   TEXT NOT NULL,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  pending_name TEXT,                                   -- 아직 가입 전 초대 대상 이름
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_notetags_target ON note_tags(target_type, target_id);

-- 6) 숙소 · 예약 · 예약 비밀 ---------------------------------------------------
CREATE TABLE stays (
  id            TEXT PRIMARY KEY,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  plan_id       TEXT NOT NULL REFERENCES trip_plans(id) ON DELETE CASCADE,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  place_id      TEXT REFERENCES places(id) ON DELETE SET NULL,
  name_private  TEXT NOT NULL,                         -- 'Melbourne City Suites'
  name_public   TEXT,                                  -- 공개 글 표기(선택: '시내 아파트')
  period_start  TEXT,
  period_end    TEXT,
  note_private  TEXT,
  public_note   TEXT,                                  -- '늦은 체크인 가능 · 주방 있음'
  is_public     INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1))
);

CREATE TABLE bookings (
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  plan_id    TEXT NOT NULL REFERENCES trip_plans(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  name       TEXT NOT NULL,                            -- '항공', '필립 아일랜드 투어'
  date_label TEXT,                                     -- '2/19 · 2/26' (자유 문자열)
  prio       TEXT NOT NULL DEFAULT '2' CHECK (prio IN ('1','2','3')),
  status     INTEGER NOT NULL DEFAULT 0 CHECK (status IN (0,1,2)),  -- 미확인/진행 중/완료
  note_private TEXT                                     -- 완료 기준·메모 (비공개)
);

-- 민감정보 전용 테이블: 공개 빌더·일반 API에서 SELECT 금지 ---------------------
CREATE TABLE booking_secrets (
  booking_id       TEXT PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
  pnr              TEXT,                               -- 항공 예약번호
  confirmation_no  TEXT,                               -- 호텔·투어 예약번호
  checkin_code     TEXT,
  passenger_names  TEXT,                               -- 여권 영문명
  phone            TEXT,
  receipt_media_id TEXT,                               -- R2 trip-private 버킷
  notes            TEXT,
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 항공 요약: bookings의 비민감 부분만 별도 투영(인포그래픽 하단 카드·허브용) — PNR·탑승객 실명 미포함 ----
CREATE TABLE flight_summaries (
  id               TEXT PRIMARY KEY,
  trip_id          TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  booking_id       TEXT REFERENCES bookings(id) ON DELETE SET NULL,
  party_id         TEXT REFERENCES trip_parties(id) ON DELETE SET NULL,
  label            TEXT NOT NULL,                       -- '부부 가는 편', '전원 오는 편'
  airline          TEXT,
  flight_no        TEXT,                                -- 'KE409' (편명은 비민감)
  dep_airport_code TEXT, dep_airport_name TEXT,
  dep_at           TEXT,                                -- ISO datetime (현지)
  arr_airport_code TEXT, arr_airport_name TEXT,
  arr_at           TEXT,
  arr_date_offset  INTEGER NOT NULL DEFAULT 0,          -- 도착일 +1일 등
  transfer_note    TEXT,                                -- '인천 12:40 → 로마 19:15', '베이징 2시간 35분 환승'
  route_note       TEXT,                                -- '직항' / '경유'
  price_per_person_krw INTEGER,                         -- 렌더 옵션 includeAmounts=true일 때만 노출(기본 제외)
  sort_order       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_flights_trip ON flight_summaries(trip_id, sort_order);

-- 7) 예산 · 지출 · 정산 -------------------------------------------------------
CREATE TABLE budget_categories (
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  name       TEXT NOT NULL,                            -- 항공/숙박/식비/…
  plan_amount_krw INTEGER NOT NULL DEFAULT 0,          -- 프로토타입 '만원' → 원 저장(×10000)
  note       TEXT,
  color      TEXT
);
CREATE INDEX idx_budget_trip ON budget_categories(trip_id, sort_order);

CREATE TABLE expenses (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_id      TEXT REFERENCES days(id) ON DELETE SET NULL,     -- 날짜 없음(일정 외) 허용
  item_id     TEXT REFERENCES itinerary_items(id) ON DELETE SET NULL,
  name        TEXT,
  amount      REAL NOT NULL DEFAULT 0,                  -- 원 통화 금액
  currency    TEXT NOT NULL DEFAULT 'KRW',              -- AUD / KRW / …
  fx_rate     REAL,                                     -- 1 외화 = ?원 (기록 시점 환율 스냅샷)
  amount_krw  INTEGER NOT NULL DEFAULT 0,               -- 정렬·합계용
  category_id TEXT REFERENCES budget_categories(id) ON DELETE SET NULL,
  payer_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  payer_name  TEXT,                                     -- 미가입 동행 이름
  spent_on    TEXT,                                     -- YYYY-MM-DD (선택)
  note_private TEXT,
  receipt_media_id TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_exp_trip ON expenses(trip_id, spent_on);
CREATE INDEX idx_exp_item ON expenses(item_id);

CREATE TABLE fx_rates (                                 -- 프로토타입 fx { AUD: 900 }
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  currency   TEXT NOT NULL,
  rate_krw   REAL NOT NULL CHECK (rate_krw > 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (trip_id, currency)
);

-- 8) 체크리스트 · 공식 링크 ---------------------------------------------------
CREATE TABLE checklists (
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  plan_id    TEXT NOT NULL REFERENCES trip_plans(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  title      TEXT NOT NULL
);
CREATE TABLE checklist_items (
  id           TEXT PRIMARY KEY,
  checklist_id TEXT NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  text         TEXT NOT NULL,
  is_done      INTEGER NOT NULL DEFAULT 0 CHECK (is_done IN (0,1)),
  is_public    INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1))  -- 허브(#0) '공개용 체크리스트'(준비물 등)로 내보낼 항목
);
CREATE INDEX idx_ckitems ON checklist_items(checklist_id, sort_order);

CREATE TABLE trip_sources (                             -- 프로토타입 sources[]
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  title      TEXT NOT NULL,
  url        TEXT NOT NULL,
  note       TEXT
);

-- 9) 미디어 (R2) --------------------------------------------------------------
CREATE TABLE media (
  id           TEXT PRIMARY KEY,
  trip_id      TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_id       TEXT REFERENCES days(id) ON DELETE SET NULL,
  item_id      TEXT REFERENCES itinerary_items(id) ON DELETE SET NULL,
  uploaded_by  TEXT REFERENCES users(id) ON DELETE SET NULL,
  r2_key_full  TEXT NOT NULL,
  r2_key_thumb TEXT NOT NULL,
  width        INTEGER,
  height       INTEGER,
  bytes        INTEGER,
  mime         TEXT NOT NULL DEFAULT 'image/webp',
  taken_at     TEXT,                                   -- EXIF 제거 전에 읽은 촬영시각
  alt_text     TEXT,
  caption_public TEXT,                                 -- 공개 캡션
  is_public    INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1)),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_media_trip_day ON media(trip_id, day_id, sort_order);

-- 9b) 동선지도 인포그래픽 렌더 기록 (템플릿 엔진) ---------------------------------
CREATE TABLE infographic_renders (
  id               TEXT PRIMARY KEY,
  trip_id          TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  template_key     TEXT NOT NULL,                       -- 'ivory-editorial' | 'dark' | 'minimal' | …
  template_version INTEGER NOT NULL DEFAULT 1,
  preset           TEXT NOT NULL DEFAULT 'editorial',   -- 'editorial'(2000×1500) | 'og'(1200×630) | 'feed'(1080×1350)
  width            INTEGER NOT NULL,
  height           INTEGER NOT NULL,
  options_json     TEXT,                                -- {includeAmounts:false, showFlightCards:true, showPartyBar:true, mergeSameCity:true, …}
  include_amounts  INTEGER NOT NULL DEFAULT 0 CHECK (include_amounts IN (0,1)),  -- 결제금액 포함(옵션, 기본 0)
  r2_key_png       TEXT NOT NULL,
  r2_key_webp      TEXT,
  data_hash        TEXT NOT NULL,                       -- 렌더 입력 모델 해시(변경 감지용)
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_renders_trip ON infographic_renders(trip_id, created_at DESC);

-- 10) 제휴 링크 ----------------------------------------------------------------
CREATE TABLE affiliate_links (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT REFERENCES trips(id) ON DELETE CASCADE,   -- 여행 홈 슬롯
  day_id      TEXT REFERENCES days(id) ON DELETE CASCADE,    -- 날짜 글 슬롯
  item_id     TEXT REFERENCES itinerary_items(id) ON DELETE SET NULL,
  partner     TEXT NOT NULL,        -- agoda | myrealtrip | klook | tiqets | usimsa | tripcom | …
  label       TEXT NOT NULL,        -- '아고다에서 이 숙소 보기'
  url         TEXT NOT NULL,
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (partner <> 'coupang')      -- 쿠팡은 승인 채널(leene1288) 밖 게재 불가 → DB 차단
);
CREATE INDEX idx_aff_trip_day ON affiliate_links(trip_id, day_id);

-- 11) 블로그 글(초안) + 발행 스냅샷(불변) + 여행 발행 매니페스트 -----------------
CREATE TABLE blog_posts (
  id            TEXT PRIMARY KEY,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_id        TEXT REFERENCES days(id) ON DELETE SET NULL,  -- NULL = #0 허브(kind='hub')
  kind          TEXT NOT NULL CHECK (kind IN ('hub','day')),  -- 'hub'=#0 전체 계획·동선 요약, 'day'=#1~#N 일차별
  series_no     INTEGER NOT NULL,                             -- 0=허브, 1..N=일차(공개 순서·표시 번호)
  slug          TEXT,                                         -- day 글은 'day-1' 등
  title         TEXT NOT NULL,                                -- 기본 '전체 계획 · 동선 요약' / '1일차 · 공항에서 호텔까지'
  intro         TEXT,                                         -- 사람이 쓴 도입부(선택)
  body_md       TEXT,                                         -- 보충 본문(마크다운, 선택)
  excerpt       TEXT,
  seo_title     TEXT,
  seo_description TEXT,
  og_media_id   TEXT REFERENCES media(id) ON DELETE SET NULL,
  hero_render_id TEXT,                                        -- 허브 상단 동선지도 인포그래픽(선택; 비우면 trips.hero_render_id)
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  published_version INTEGER,                                  -- 마지막 공개된 trip_publications.version
  published_at  TEXT,
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (trip_id, kind, day_id)
);
CREATE INDEX idx_posts_trip ON blog_posts(trip_id, kind, status);
CREATE UNIQUE INDEX idx_posts_one_hub ON blog_posts(trip_id) WHERE kind = 'hub';  -- SQLite UNIQUE는 NULL 중복 허용 → 부분 인덱스
CREATE UNIQUE INDEX idx_posts_series_no ON blog_posts(trip_id, series_no);
CREATE INDEX idx_posts_day ON blog_posts(day_id) WHERE kind = 'day';

CREATE TABLE trip_publications (                              -- 여행 전체 발행 스냅샷(불변)
  id            TEXT PRIMARY KEY,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  version       INTEGER NOT NULL,
  manifest_json TEXT NOT NULL,   -- {trip:{공개 메타}, days:[{n,date,title,summary,postId}], hasAffiliate, ...}
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (trip_id, version)
);

CREATE TABLE blog_snapshots (                                 -- 게시물별 공개 DTO(불변, 화이트리스트)
  id            TEXT PRIMARY KEY,
  post_id       TEXT NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  publication_version INTEGER NOT NULL,
  content_json  TEXT NOT NULL,   -- PublicDayPost DTO (§4.5) — 민감정보 없음
  content_hash  TEXT NOT NULL,   -- sha256(content_json)
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_snap_post ON blog_snapshots(post_id, publication_version DESC);
CREATE INDEX idx_snap_trip ON blog_snapshots(trip_id, publication_version);

-- 12) 기타: 임포트 기록 · 공유 링크 -------------------------------------------
CREATE TABLE import_jobs (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id      TEXT REFERENCES trips(id) ON DELETE SET NULL,
  source_kind  TEXT NOT NULL CHECK (source_kind IN ('html_state','json')),
  status       TEXT NOT NULL CHECK (status IN ('ok','partial','failed')),
  report_json  TEXT,                                   -- 건수·경고·민감정보 의심 목록
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE share_links (                              -- Phase 2 편집 초대 링크
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  token      TEXT NOT NULL UNIQUE,
  role       TEXT NOT NULL CHECK (role IN ('viewer','editor')),
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
