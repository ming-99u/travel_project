# travel_project — 트래블모아

> 여행 계획(Plan) → 여행 중 관리(Live) → **동선지도 인포그래픽 · 날짜별 여행기 시리즈(Publish)** 를 한 데이터로 잇는 개인 여행 플래너 + 여행기 플랫폼 — **1차 MVP + V2 고도화(2026-12-26)**.
>
> **라이브**: https://travel.mmiinngg.com (Cloudflare Workers · 커스텀 도메인 연결 완료)

- 저장소: `ming-99u/travel_project` (Private 유지)
- 스택: **Next.js 16.4.6 (App Router) + TypeScript + Tailwind CSS 4** · Cloudflare Workers(`@opennextjs/cloudflare`) · **D1**(`db/migrations/0001_init.sql` + `0002_v2.sql`) · R2 바인딩 · Leaflet + OpenStreetMap(무료)
- 기획 문서: `reports/trip-blog-platform-mvp-spec-2026-12-26.md` · **V2 로드맵·백로그: `docs/V2-ROADMAP.md`**

---

## 1. 지금 동작하는 것 (1차 MVP)

| 영역 | 화면 · 기능 | 상태 |
|---|---|---|
| 랜딩 `/` | 웜 아이보리 에디토리얼 히어로 · 샘플 여행(`멜버른 7박 8일`) 진입 · OG 인포그래픽 미리보기 · **HTML/JSON 플래너 임포터** | ✅ |
| 플래너 `/app/trips/[id]` | 7탭: **일정(8일) · 숙소 · 예약(민감정보 분리) · 체크리스트 · 예산/환율(AUD↔KRW) · 동선지도 · 발행/블로그** · 인라인 편집/추가/체크 · 자동 저장(`localStorage` + D1 API 스텁) | ✅ |
| 동선지도 인포그래픽 | 좌측 번호별 구간 카드 + 우측 벡터 지도(컬러 이동수단 경로·소요시간 콜아웃) + 하단 항공 카드/함께하는 기간 바 + 각주 · **템플릿 3종**(웜 아이보리 / 다크 / 미니멀) · 크기 2종(4:3 2000×1500 / OG 1200×630) · 옵션 6종 · **PNG 원클릭 다운로드** · 대표 이미지 저장 | ✅ |
| 구글 지도 | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` 있으면 클릭 시 Maps JavaScript API로 핀·경로 렌더(지연 로딩), 없으면 **클린 벡터 SVG 지도 + 구글 지도 열기 링크** | ✅ |
| 공개 여행기 허브 | `/au/melbourne/melbourne-2027-7n8d` — `#0 전체 계획 · 동선 요약`: 동선지도 + 일정 표 + 숙소 비교 표 + 공개 체크리스트 + 시리즈 목차 + 제휴 슬롯 + JSON-LD | ✅ |
| 공개 일차 글 | `/au/melbourne/melbourne-2027-7n8d/day/1` ~ `/day/8` — breadcrumb · 타임라인 · 팁 · 제휴 슬롯 · 이전/다음 · 시리즈 목차 · JSON-LD | ✅ |
| 색인 페이지 | `/au`(국가) · `/au/melbourne`(도시) · `/day/1`→시리즈 일차 리다이렉트 · `/sitemap.xml` · `/robots.txt` · `/llms.txt` | ✅ |
| 제휴 · 공정위 표기 | `"제공받습니다"` 자동 배지(제목 아래 18px 굵게) · `rel="sponsored nofollow noopener noreferrer"` 강제 · **쿠팡 도메인 차단 가드** | ✅ |
| 시드 | `lib/data/demo-trip.json` — 멜버른 7박 8일 **비식별 데모**(일정 62 · 팁 17 · 예약 11 · 체크 60 · 예산 6 · 숙소 4 · 링크 18 · 구간 카드 5 · 이동수단 4 · 항공 2) | ✅ |

**아직 없는 것(Phase 2)**: Google OAuth 로그인/다중 사용자, R2 사진 업로드, 서버 측 `satori` 인포그래픽 자동 렌더, 시리즈 마크다운/HTML 내보내기, PWA, 애드센스(도메인 승인 전 OFF).

### V2 고도화 (2026-12-26 1차 구현 완료 — 상세 `docs/V2-ROADMAP.md`)

| 영역 | 화면 · 기능 | 상태 |
|---|---|---|
| **내 여행** `/app` | 게스트 쿠키 세션(`tp_uid`)·프로필(핸들·표시 이름·비공개 이메일) · 새 여행 만들기(기간만큼 일차 생성) · 샘플 멜버른 복제 · 삭제 · 내 여행 카드 목록 | ✅ |
| **한눈에(한 페이지 설계)** `/app/trips/[id]` 기본 탭 | 좌측 구간·일차 타임라인 + 우측 **실제 지도(Leaflet/OSM)** 구간 번호 핀·선택 일차 핀/경로 + 하단 항공·이동·비용·숙박/일정·체크리스트 요약 바 + 선택 일차 인라인 편집 | ✅ |
| **지도·검색으로 설계** | 검색창 → `/api/geo/search`(Nominatim 프록시·D1 캐시·레이트리밋) → 결과 클릭 시 일차·시간에 핀+일정 저장 · 지도 클릭 → 역지오코딩 → 추가 · `GOOGLE_MAPS_API_KEY` 넣으면 Google 어댑터로 자동 전환(`lib/geo.ts`) | ✅ |
| **비용 관리** | 예산 vs 실지출 · 통화 환산(추가/삭제) · 카테고리별/일자별/결제자별 · **N빵(인원별)** · 결제 여부(paid) · 더치페이 정산 · 카테고리 추가/삭제 | ✅ |
| **여행 전체 공유** `/s/[token]` | 읽기 전용 한 페이지 공유 · 예약번호/PNR/전화/이메일/개인 메모/지출 내역 자동 제외 + 남은 문장 마스킹 · 공유 ON/OFF(토큰 유지) · 복사 버튼 | ✅ |
| **여행 블로그 글** `/blog/[tripSlug]/[postSlug]` | 여행당 무제한 글 · 임시저장/공개 · 개별 slug 공개 URL · 시리즈 내비(이전/다음/목록) · 제휴 대가성 문구 배지 · 마크다운 렌더 · 공개 시 PII 마스킹 · `/blog` 전체 목록 | ✅ |
| **안(Option)** | 현재 설계 복제(`+ 안 복제`) · 요약 비교 표 · 전환 · 삭제(활성 제외) | ✅ |
| **D1 실제 API** | `/api/trips`(GET·POST) · `/api/trips/[id]`(GET·PUT·PATCH·DELETE) · `/items(/[itemId])` · `/bookings(/[bookingId]/secret)` · `/expenses` · `/checklist` · `/posts(/[postId])` · `/options` · `/share` · `/api/geo/search|reverse` · `/api/profile` | ✅ |
| **예약 민감정보 분리** | `tp_booking_secrets` 테이블 + 전용 API (일반 목록·공유·블로그 경로에서 SELECT 안 함) | ✅ |

> V2 앱이 쓰는 테이블은 `db/migrations/0002_v2.sql` 의 `tp_*` 6개(`tp_profiles`, `tp_trips`, `tp_trip_options`, `tp_booking_secrets`, `tp_posts`, `tp_geo_cache`). 기존 `0001_init.sql` 32테이블(공개 스냅샷용 DDL)은 그대로 둔다.

---

## 2. 빠른 시작

```bash
npm install
npm run dev          # http://localhost:3100
```

| 명령 | 설명 |
|---|---|
| `npm run dev` / `npm run start` | 로컬 개발(3100) / 빌드 결과 실행 |
| `npm run build` | Next.js 프로덕션 빌드 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | 단위 테스트 23개 (민감정보 스캐너 · 정산 · 제휴 가드 · 임포터 · 인포그래픽 모델 · 공개 DTO) |
| `npm run check:sensitive` | 저장소 전체에 민감정보 패턴(이메일·전화·PNR·예약번호 형태…)이 들어갔는지 검사 |
| `npm run cf:build` / `npm run cf:deploy` | OpenNext 빌드 / Cloudflare Workers 배포 |
| `npm run db:migrate:local` / `:remote` | D1 마이그레이션(`db/migrations/0001_init.sql`) 적용 |

로컬에서는 Cloudflare 바인딩이 없어 앱이 **브라우저 localStorage** 로 저장하고, `/api/trips/:id` PUT 은 `{ persisted:false, storage:"local" }` 로 답한다. Workers 배포 + D1 바인딩이 있으면 같은 API 가 `trips` 행을 upsert 한다.

### 주요 경로

```
/                                         랜딩 + HTML 플래너 임포터
/app                                      내 여행 대시보드 (새 여행 · 샘플 복제 · 프로필)
/app/trips/<tripId>                       플래너 (?tab=overview|days|map|budget|stays|bookings|checks|posts|share|publish)
/s/<shareToken>                           여행 전체 공유(읽기 전용 · noindex)
/blog · /blog/<tripSlug> · /blog/<tripSlug>/<postSlug>   여행 블로그 글 목록·글
/app/trips/melbourne-2027                 샘플 복사 안내(옛 데모 주소)
/app/trips/<tripId>?tab=days              일정/숙소/예약/체크/비용/동선지도/여행 블로그/공유/발행 센터
/app/trips/melbourne-2027?tab=map         동선지도 인포그래픽 생성기(기본) / 지도 보기
/au/melbourne/melbourne-2027-7n8d         공개 여행기 허브 (#0 전체 계획 · 동선 요약)
/au/melbourne/melbourne-2027-7n8d/day/2   #2 2일차 여행기
/au · /au/melbourne                       국가 · 도시 색인
/api/trips/:id (GET·PUT)                  여행 상태 API (D1 스텁)
/api/import/preview (POST)                서버에서도 같은 임포터 파서 사용
/api/infographic/model (GET)              화이트리스트 인포그래픽 모델 JSON
/api/health                               상태 확인 ({ d1: boolean })
```

---

## 3. 코드 구조

```
app/
  page.tsx                                랜딩(서버) + Importer(클라이언트)
  app/layout.tsx · app/page.tsx · app/trips/[id]/page.tsx   비공개 플래너(noindex)
  [country]/page.tsx · [country]/[city]/page.tsx            국가·도시 색인
  [country]/[city]/[slug]/page.tsx                          공개 허브 #0
  [country]/[city]/[slug]/day/[n]/page.tsx                  공개 일차 글 #n
  day/[n]/page.tsx                                          /day/1 → 시리즈 일차로 리다이렉트
  sitemap.ts · robots.ts · llms.txt/route.ts
  api/trips/[id]/route.ts · api/import/preview/route.ts · api/infographic/model/route.ts · api/health/route.ts
components/
  InfographicSvg.tsx                      2000×1500 SVG 렌더러(서버·클라이언트 공용, 6분할 레이아웃)
  InfographicStudio.tsx                   템플릿·크기·옵션·미리보기·PNG 다운로드·대표 이미지 저장·구간/이동/항공 편집
  InfographicExport.ts                    SVG → Canvas → PNG (브라우저, 서버 호출 0)
  PlannerVectorMap.tsx · GoogleMapPanel.tsx   벡터 지도 / Google Maps 지연 로딩(키 있을 때)
  PlannerWorkspace.tsx                    7탭 워크스페이스(자동 저장, D1 API 스텁 연결)
  planner/*.tsx                           DaysTab · StaysTab · BookingsTab · ChecksTab · BudgetTab · MapTab · PublishTab
  AffiliateSlot.tsx                       "제공받습니다" 자동 배지 + 제휴 링크 슬롯
  Importer.tsx                            브라우저 HTML/JSON 임포터(미리보기 → 저장)
  JsonLd.tsx · PngDownloadButton.tsx
lib/
  types.ts                                플래너 데이터 모델
  sensitive.ts                            민감정보 스캔·마스킹(규칙 7종)
  importer.ts                             프로토타입 HTML/JSON → TripState 정규화 + 파생(구간·이동·항공·동행)
  affiliate.ts                            쿠팡 차단 · rel 강제 · 배지 불변식
  settle.ts                               더치페이 정산(프로토타입 settle 이식) · 환산
  public/build.ts                         **공개 화이트리스트 DTO 빌더**(허브·일차)
  infographic/model.ts                    **인포그래픽 모델 빌더**(화이트리스트 + 민감정보 마스킹)
  infographic/templates.ts                템플릿 3종 토큰 · 프리셋 2종
  infographic/geo.ts + geo/victoria-land.json  Natural Earth 해안선(공개 도메인) 투영
  data/demo-trip.json · data/trip.ts      비식별 데모 여행
db/migrations/0001_init.sql               D1 스키마 32 테이블 (기획서 §4.3 DDL)
docs/workflows/*.yml                      GitHub Actions (아래 4장 설명)
tests/*.test.ts                           node:test + tsx
scripts/check-sensitive.ts                저장소 민감정보 패턴 검사
```

---

## 4. 보안 · 프라이버시 모델 (먼저 읽을 것)

1. **공개 빌더 화이트리스트** — `lib/public/build.ts` 와 `lib/infographic/model.ts` 는
   `bookings` · `bookingSecrets` · `expenses` · `budget` · 비공개 체크리스트 · `privateMemo` ·
   `stays.namePrivate/notePrivate` · `items.note` 를 **읽지 않는다**.
   테스트(`tests/model-public.test.ts`)는 이 필드 전부에 `MARK_…` 표식을 심고 공개 DTO·인포그래픽 모델에 한 글자도 나오지 않는지 확인한다.
2. **민감정보 스캔·마스킹** — `lib/sensitive.ts` 규칙: 이메일 · 전화번호 · 항공 PNR 형태(영문 2+숫자 2 이상 섞인 6자리) · 예약번호 형태(`예약번호 #` + 숫자) · 카드번호 · 여권번호 형태 · 주민번호 형태.
   임포터가 지우고(`•••`), 공개 DTO·인포그래픽 모델은 만들고 나서 한 번 더 `redactDeep` 을 통과시키며, 발행 탭은 공개 대상 문장을 스캔해 의심이 남으면 발행 버튼을 잠근다.
3. **예약 민감정보 분리** — 플래너에서 PNR·확인번호·체크인 코드·탑승객 영문명·전화는 `<details>🔒 민감정보` 안에만 입력하고 **일반 상태와 다른 localStorage 키**(`travel-project:secrets:<id>`)에 저장한다. D1 에서는 `booking_secrets` 테이블(같은 `db/migrations/0001_init.sql`).
4. **비공개 경로** — `/app/*` 와 `/api/trips/*` 는 `X-Robots-Tag: noindex, nofollow` + `Cache-Control: private, no-store` (next.config.ts 헤더 + `app/app/layout.tsx` 메타).
5. **제휴** — `lib/affiliate.ts` 가 쿠팡 호스트(`coupang.com` / `coupang.kr` / `link.coupang.com`)를 거부한다(DB DDL 의 `CHECK (partner <> 'coupang')` 와 같은 규칙). 링크 속성은 화면이 아니라 `toRenderableAffiliates()` 가 강제한다. 제휴 링크가 1개 이상이면 `AffiliateSlot.tsx` 의 배지가 자동으로 렌더된다(끄는 옵션 없음).
6. **임포터** — 업로드 HTML 의 JS·CSS 는 실행하지 않고 `<script id="state">` JSON 문자열만 `JSON.parse` 한다(2MB · 60일 · 3,000항목 상한).
7. **데모 시드** — `lib/data/demo-trip.json` 에는 실제 예약번호·PNR·이메일·전화·실명이 없다. `tests/sensitive.test.ts` 가 데모 시드 전체를 스캔해 0건을 확인한다.

---

## 5. 동선지도 인포그래픽 · 임포터 사용법

### 인포그래픽 (`/app/trips/melbourne-2027?tab=map`)
- **템플릿**: `ivory-editorial`(기본) · `dark` · `minimal` — 토큰은 `lib/infographic/templates.ts`. 새 템플릿 = 토큰 묶음 추가.
- **크기**: `editorial` 2000×1500 · `og` 1200×630(하단 항공 카드·기간 바를 접은 컴팩트 레이아웃).
- **옵션**: 같은 도시 연속 숙박 합치기(기본 ON) · 구간 썸네일 · 하단 항공 카드 · 함께하는 기간 바 · 핸들 워터마크 · **결제금액 표시(기본 OFF, 켜면 `flight_summaries.price_per_person_krw` 만)**.
- **PNG 다운로드**: `components/InfographicExport.ts` 가 SVG 를 캔버스에 다시 그려 PNG 로 저장한다(서버 호출 0 · 메타데이터 없음).
- **대표 이미지로 저장**: `trips.hero_render_id` 에 해당하는 `hero` 메타를 저장하고, 공개 허브 상단·발행 준비 상태에 반영된다.
- **지도 데이터**: `lib/infographic/geo/victoria-land.json` 은 Natural Earth 1:10m land(공개 도메인)를 빅토리아 bbox 로 잘라 단순화한 것(5.7KB). 다른 지역 여행은 같은 형식(bbox + polygons)의 파일을 추가하고 `geo.ts` 의 import 를 바꾸면 된다.
- 썸네일은 외부 이미지 대신 구간 색으로 그린 벡터 일러스트다(외부 이미지를 SVG 에 넣으면 캔버스가 오염되어 PNG 저장이 막히는 문제를 피하려는 선택).
- 이동 시간 문구는 `lib/infographic/model.ts` 의 고정 각주로 항상 붙는다: "이동 시간은 대략치예요. 항공 시간·가격은 예약 시점 기준이며 실제와 다를 수 있어요. …"

### 임포터 (랜딩 하단)
1. 플래너 HTML 파일(또는 JSON 붙여넣기) 선택 → `<script id="state">` 파싱
2. 민감정보 의심 문자열은 `•••` 로 지우고, 건수·경고·파생 결과(구간 카드·이동수단·항공 카드·동행 기간)를 미리보기로 보여 준다
3. "이 브라우저에 저장하고 플래너 열기" → `localStorage` 에 저장 후 `/app/trips/imported-…` 로 이동
4. 일정은 날짜 오름차순으로 재정렬되고 `no`(1..N)가 다시 매겨진다.

---

## 6. 미연결 외부 리소스 설정 방법

> 이번 작업에서는 Cloudflare DNS·D1 생성·유료 API 키를 만들지 않았다. 아래는 사용자가 직접 한 번씩 해 주면 되는 것들이다.

### 6.1 GitHub Actions 워크플로 (`docs/workflows/`)
GitHub App 토큰에 `workflows` 쓰기 권한이 없으면 `.github/workflows/*.yml` 푸시가 거부되므로 워크플로 파일은 `docs/workflows/` 에 둔다.
Actions 를 켜려면 두 파일을 `.github/workflows/` 로 복사해 커밋하면 된다.

- `docs/workflows/ci.yml` — push/PR 마다 `npm ci → tsc → test → check:sensitive → build`
- `docs/workflows/cloudflare-deploy.yml` — `main` push(또는 Run workflow) 시 OpenNext 빌드 → `wrangler deploy`
  - 필요한 저장소 Secrets: `CLOUDFLARE_API_TOKEN`(Workers Scripts Edit + D1 Edit + R2 Edit), `CLOUDFLARE_ACCOUNT_ID`
  - 선택 Variables: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`(브라우저 키), `NEXT_PUBLIC_SITE_URL`

### 6.1b 로그인 (Google OAuth, 로그인 베이스)
- 공개: 홈, 관리자 공개 여행, 공개 블로그, 공유 링크. 로그인 필요: 내 여행 만들기/편집, 지출·예약, 블로그 작성, 공유 관리.
- Google Cloud Console에서 OAuth 클라이언트(웹)를 만들고 승인된 리디렉션 URI에
  `https://travel.mmiinngg.com/api/auth/google/callback` 를 등록한다.
- Worker 시크릿으로 등록한다(코드·저장소에 값 금지):
  `npx wrangler secret put GOOGLE_OAUTH_CLIENT_ID`
  `npx wrangler secret put GOOGLE_OAUTH_CLIENT_SECRET`
  `npx wrangler secret put AUTH_SECRET`  (긴 무작위 문자열)
  `npx wrangler secret put ADMIN_EMAILS` (관리자 이메일, 쉼표 구분)
- 마이그레이션 `db/migrations/0003_auth.sql` 을 원격 D1에 적용한다:
  `npm run db:migrate:remote` (배포 워크플로는 마이그레이션을 자동 적용하지 않는다)
- 기존 게스트 여행은 같은 브라우저에서 처음 로그인할 때 계정으로 승계된다.

### 6.1c 관리자 공개 여행 제휴 링크 (세시간전)
- 관리자 공개 여행(멜버른 샘플 허브)에는 예약 항목별 제휴 링크가 붙는다. 일반 사용자 블로그에는 붙지 않는다.
- 항목 링크는 세시간전 Studio에서 관리자 계정으로 생성해 빌드 환경변수(GitHub Variables 또는 로컬 env)에 넣는다.
  값이 비어 있으면 링크가 표시되지 않는다. 예약번호·실명·결제 정보는 코드/샘플에 넣지 않는다.
  - `NEXT_PUBLIC_AFFILIATE_ITEM_MELBOURNE_STAY_URL` (멜버른 숙소)
  - `NEXT_PUBLIC_AFFILIATE_ITEM_PORT_CAMPBELL_STAY_URL` (포트 캠벨 숙소)
  - `NEXT_PUBLIC_AFFILIATE_ITEM_PHILLIP_ISLAND_TOUR_URL` (필립 아일랜드 투어)
  - `NEXT_PUBLIC_AFFILIATE_ITEM_PUFFING_BILLY_URL` (퍼핑 빌리 티켓)
  - `NEXT_PUBLIC_AFFILIATE_ITEM_RENTAL_CAR_URL` (렌터카 검색)
  - `NEXT_PUBLIC_AFFILIATE_ITEM_FLIGHT_URL` (항공권 검색)
- 도시 카테고리 검색 링크: `NEXT_PUBLIC_AFFILIATE_HOTEL_URL` 등 (`{city}` 치환, lib/monetization.ts).
- 플래너 발행 탭에서도 항목별 링크를 직접 편집할 수 있다(카테고리·예약 항목 연결·상품/검색 종류).
- 모든 제휴 영역에는 공정위 대가성 고지가 자동 표시된다.

### 6.2 Cloudflare D1
```bash
npx wrangler login
npx wrangler d1 create travel-project-db            # 출력의 database_id 를 wrangler.jsonc 에 넣는다
npx wrangler d1 migrations apply travel-project-db --remote   # db/migrations/0001_init.sql (32 테이블)
```
- `wrangler.jsonc` 의 `d1_databases[0].database_id` 를 `REPLACE_WITH_D1_DATABASE_ID` 에서 바꾼다.
- 바인딩이 붙으면 `/api/health` 의 `d1` 이 `true`, `/api/trips/:id` PUT 이 `trips` 행을 upsert 한다(전체 정규화 저장은 Phase 2 — 지금은 상태가 여전히 localStorage 가 정본).

### 6.3 Cloudflare R2 (사진 · 인포그래픽 PNG)
```bash
npx wrangler r2 bucket create travel-project-media     # 공개: img.<domain> 커스텀 도메인
npx wrangler r2 bucket create travel-project-private   # 비공개: 영수증·예약서 (공개 도메인 없음)
```
- `wrangler.jsonc` 에 `MEDIA_PUBLIC` · `MEDIA_PRIVATE` 바인딩이 예약되어 있다.
- 공개 버킷은 R2 → Settings → Custom domain 으로 `img.travel.mmiinngg.com` 같은 도메인을 붙인다(egress 0원).

### 6.4 도메인 `travel.mmiinngg.com`
1. Cloudflare 대시보드 → Workers & Pages → `travel-project` → Settings → Domains & Routes → **Add custom domain** → `travel.mmiinngg.com`
2. `mmiinngg.com` 존에 자동으로 프록시 CNAME 레코드가 생긴다(DNS 는 건드리지 않았다).
3. `wrangler.jsonc` `vars.NEXT_PUBLIC_SITE_URL` 이 `https://travel.mmiinngg.com` 로 맞는지 확인 → 재배포.

### 6.5 Google Maps (선택 — 없어도 벡터 지도로 동작)
1. 전용 Google Cloud 프로젝트 + 결제 계정 등록(무료 한도만 써도 결제 계정 필요)
2. **예산 알림 $1 / $5 / $10, 예산 상한 $10**
3. API별 **일일 쿼터 하드캡**(무료 한도 ÷ 31): Maps JavaScript API 250/일 · Places Autocomplete 250/일 · Place Details(Pro) 150/일 · Routes Compute Routes Essentials 250/일 · Embed API 제한 없음
4. 브라우저 키 1개: HTTP 리퍼러 `https://travel.mmiinngg.com/*`, `http://localhost:3100/*` + API 제한(Maps JavaScript / Places New / Routes / Embed)
5. 값을 넣는 곳: `wrangler.jsonc` → `vars.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (또는 빌드 env / GitHub Variables). `NEXT_PUBLIC_*` 은 빌드 시 인라인되므로 **값을 바꾸면 재배포**해야 한다.
6. 지도는 클릭할 때만 로드한다(탭을 열기만 해서는 Maps 호출 0). 공개 페이지는 지금 임베드·지도 없이 벡터 인포그래픽만 쓴다.

### 6.6 그 밖
- **애드센스**: 도메인 승인 전까지 광고 코드 0. 승인 후 `adsbygoogle` + `ads.txt` 삽입.
- **GA4 · 서치콘솔**: 새 속성 등록 후 스크립트·메타 추가(아직 없음).
- **IndexNow**: 발행 시 핑은 Phase 2 의 `/api/publish` 에서 붙인다.

---

## 7. 알려진 한계 · 다음 단계
- 로그인은 **게스트 쿠키 세션(`tp_uid`)** 만 있다. 다른 기기에서 이어 쓰는 로그인(이메일 매직링크/Google OAuth)은 로드맵 V2-19.
- D1 저장은 V2의 문서 기반(`tp_trips.state_json` = 활성 안 TripState + `tp_trip_options.state_json`) 이다. 기존 `0001_init.sql` 정규화 DDL(32테이블)과 `blog_snapshots` 스냅샷 발행 파이프라인은 아직 쓰지 않는다.
- 공개 시리즈 페이지(`/au/melbourne/...`)는 데모 시드 스냅샷이다. 새 여행의 공개는 공유(`/s/[token]`)와 여행 블로그(`/blog/...`)가 담당한다.
- 백로그 큐(V2-08 ~ V2-23): `docs/V2-ROADMAP.md` — 매일 10:00·21:00 예약 작업이 위에서부터 1~2개씩 처리한다.
- 인포그래픽 지도 배경은 빅토리아(멜버른·그레이트오션로드)만 들어 있다.
- 한글 폰트는 시스템 폰트 스택(Noto Serif/Sans KR, Apple SD Gothic Neo…)을 쓴다. PNG 에 임의 웹폰트를 쓰려면 폰트를 SVG 안에 base64 로 넣어야 한다.
