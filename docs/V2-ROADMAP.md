# travel_project V2 고도화 로드맵 · 백로그 큐

> 기준: 2026-12-26 (1차 구현·배포 완료) · **2026-12-27 V3 UX 전면개편·한글 지도 검색 배포 완료** · **2026-12-27 2차 V2-08 커버 이미지(R2)·V2-09 카테고리 배지·핀 상세 팝업 배포 완료** · 라이브 `https://travel.mmiinngg.com` · 저장소 `ming-99u/travel_project` (Private)
> 반복 실행: 매일 **10:00 / 21:00** (예약 작업 `🗺️-travel-project-하루-2회-고도화·배포`)
> 매회 규칙: 아래 **백로그 큐에서 위에서부터 미완료([ ]) 1~2개**를 골라 구현 → `typecheck` · `npm test` · `opennextjs-cloudflare build` → (필요 시) `wrangler d1 migrations apply --remote` → `wrangler deploy` → Playwright 라이브 검증(PC 1440×900 + 모바일 390×844) → 이 문서 체크 업데이트 → 커밋·푸시. 모든 항목이 [x]가 되면 실사용 버그·모바일 UX·성능 점검으로 전환.

---

## V3 (2026-12-27) — “쉽고 깔끔한 UX” 전면개편 · 한글 지도 검색

사용자 피드백(10개 탭이 너무 복잡, 한글 검색이 잘 안 됨)에 따른 전면 단순화. **기존 내부 컴포넌트·데이터는 전부 보존·재사용**했다.

- [x] **V3-01** 10개 탭 → **4개 핵심 탭**(`여행 지도`·`비용`·`준비`·`여행기`) + 우상단 `공유` 버튼/모달
  - 헤더: `← 내 여행` · 여행 제목 + D-day + `날짜 · N박 M일` 한 줄 · `기본안 ▾` 드롭다운(안 전환 / `+ 안 복제` / `안 비교`) · 우측 `자동 저장됨` + `공유`
  - `여행 지도`(기본, `OverviewTab.tsx` 전면 개편): 일차 칩(가로 스크롤 + 숙소 1줄 뱃지) · 선택 일차 일정 카드(시간·이름·한 줄 메모·삭제, 좌표 텍스트 제거 → 핀 아이콘) · 실시간 자동완성 검색 · 큰 Leaflet 지도(검색 결과 클릭 시 `flyTo`) · 지도 클릭 미니 팝오버 · 하단 sticky 요약 바(예산/지출·일정·체크·블로그 글, 클릭 시 해당 탭 이동)
  - `준비`(`PrepTab.tsx`): 숙소(StaysTab)·예약(BookingsTab+민감정보)·체크리스트(ChecksTab)·여행 정보/메모(소개·나만 보는 메모·참고 안내·공식 링크·항공/이동 요약) 한 페이지
  - `여행기`(`JournalTab.tsx`): PostsTab + 접힌 `공개 페이지 설정 · 제휴 링크`(구 발행 센터 = PublishTab)
  - `공유` 모달(`ShareModal.tsx`): ShareTab(전체 공유 ON/OFF·링크 복사·개인정보 자동 숨김 안내) + `동선 지도 이미지로 저장`(InfographicStudio)
  - 구 주소(`?tab=stays` 등)는 새 탭으로 매핑, `?tab=share`는 공유 모달을 연다.
- [x] **V3-02** 한글 지도 검색 재설계 (`lib/geo.ts`, `/api/geo/search`)
  - 무료 멀티 프로바이더 병렬 호출 + タイム아웃 가드: **Photon**(퍼지·영문) + **Nominatim**(한국어 표시 이름·`name:ko`·`namedetails`) + **Open-Meteo Geocoding**(GeoNames 한글 도시·동네)
  - 한글→영문 **별칭 사전**(`KOREAN_PLACE_ALIASES` 장소 표현 + `KOREAN_PLACE_WORDS` 단어)으로 `십이사도`→`The Twelve Apostles Victoria`, `멜버른 스카이덱`→`Melbourne Skydeck`, `퍼핑빌리`→`Puffing Billy Railway`, `시드니 오페라하우스`→`Sydney Opera House`, `제주 협재해변`→`Hyeopjae Beach` 등 보정. 부분 번역은 원문 유지.
  - 점수·순위·병합(`rankAndMerge`): 지명 유형(도시·동네·명소 > 버스정류장·식당), 이름 일치도, importance, `near` 거리 가중, 한글이름 가점. 같은 장소는 근접 좌표+이름으로 합쳐 한국어 이름을 대표로 선택. 잡음(낮은 점수)은 잘라 냄.
  - D1 `tp_geo_cache` 7일 캐시 유지(캐시 키 접두사 `s3:`로 올려 예전의 부정확한 캐시 무시), IP당 30회/분 레이트리밋, Nominatim 초당 1회 간격 가드, 시간대별 타임아웃(5.5초) — **유료 API·키 없음**
  - 프론트: **300ms 디바운스 실시간 자동완성** 드롭다운(엔터 불필요, 클릭 한 번 → 현재 일차에 `+ 추가` + 지도 이동), 한글 placeholder `장소 검색 (예: 멜버른 스카이덱, 성수동, 에펠탑)`
  - 라이브 테스트 13종(`멜버른`, `십이사도`, `멜버른 스카이덱`, `퍼핑빌리`, `시드니 오페라하우스`, `에펠탑`, `로마 콜로세움`, `도쿄타워`, `성수동`, `경복궁`, `제주 협재해변`, `그레이트오션로드`, `필립아일랜드`) 모두 1위 정확.
- [x] **V3-03** 버그·용어 정리: `2/19(금) (금)` 요일 중복 제거(OverviewTab·`/au/[country]/[city]`), 일정 추가 후 `일정 N개` 즉시 갱신(헤더의 stale 옵션 요약 제거 → state에서 직접 계산), `안(Option)`→`기본안 ▾`, `D1에 저장됨`→`자동 저장됨`, `booking_secrets`·`tp_*`·`게스트 세션`·`세션 ID`·`UTC` 같은 개발 용어 제거, `/app`·`/s/[token]` 톤 통일.
- [x] **V3-04** 검증: `tsc --noEmit` · `npm test` 55/55(geo 테스트 10개 추가) · `check:sensitive` 0건 · `next build` · `opennextjs-cloudflare build` · `wrangler deploy` → 라이브 Playwright(PC 1440×900 + 모바일 390×844) pageerror 0 · console error 0 · 가로 넘침 0px · 체크 37/37 통과(정보 11) · 스크린샷 25장(`downloads/travel-project-v3/`).

---

## V2-08 · V2-09 (2026-12-27 2차) — 여행기 커버 이미지(R2) · 지도 카테고리 배지 + 핀 상세 팝업

- [x] **V2-08** 여행기 글 커버 이미지 업로드 (R2 `MEDIA_PUBLIC` = `travel-project-media`)
  - `여행기` 탭 글 작성/편집(`PostsTab.tsx` + `CoverUploader.tsx`)에 끌어다 놓기·클릭 선택 커버 영역. 브라우저에서 `createImageBitmap`(EXIF 방향 반영) → canvas 재인코딩으로 **긴 변 1600px 이하 · WebP(품질 0.82)** 변환 → EXIF(촬영 위치·기기 정보) 자동 제거. 잘못된 파일·25MB 초과 원본은 한국어 오류로 안내.
  - `POST/DELETE /api/trips/[id]/posts/[postId]/cover` — 게스트 세션 + 여행 소유자 확인, 5MB 제한(413 `file_too_large`), 매직바이트로 실제 MIME 확인(415 `invalid_type`), R2 키는 `covers/<트립>/<글>/<무작위 hex>.<확장자>`(추측 불가). 글의 `cover_url` 은 `/media/covers/...`.
  - 공개 서빙 `GET/HEAD /media/[...key]` — `isSafeMediaKey`(커버 폴더만·경로 탈출 차단) 통과한 객체만 R2 에서 읽어 `Content-Type: image/webp`, `Cache-Control: public, max-age=31536000, immutable`, ETag·304(If-None-Match) 응답.
  - 연결: 공개 글(`/blog/[tripSlug]/[postSlug]`) 본문 상단 대표 이미지 + `og:image`·`twitter:image`(summary_large_image)·JSON-LD `image`, 여행 블로그 목록(`/blog/[tripSlug]`)·전체 목록(`/blog`) 카드 썸네일, 편집기 글 목록 썸네일.
  - 정리: 커버 교체(POST)·`DELETE .../cover`·글 `PATCH` 의 coverUrl 변경·글 `DELETE` 시 예전 R2 객체를 best-effort 로 삭제(실패해도 글 저장/삭제는 성공).
- [x] **V2-09 (남은 것)** 지도 검색 결과 카테고리 배지 + 핀 클릭 상세 팝업
  - `lib/geo.ts` `classifyPlace()` — OSM `osm_value`/`osm_key`·GeoNames feature_code → 한글 배지 **숙소·식당·카페·관광·박물관·전망대·테마파크·성당·사원·해변·공원·자연·시장·쇼핑·공항·교통·도시·동네·장소**. `GeoPlace.osmKey` 추가, 검색 자동완성 각 결과에 작은 배지(`place-category-badge`). 장소 카테고리는 일정 항목 `category` 에도 저장.
  - 핀 클릭(`TripMap.onPinClick` → `data-pin-id`) → 지도 위 미니 상세 팝업(`pin-detail-popup`): 카테고리 배지 · `D{n} 일정` · 장소 이름 · 주소 · **시간 수정** · **메모 수정**(바꾸면 왼쪽 일정 카드에 즉시 반영·자동 저장) · **일정에서 빼기** · 닫기(Esc). 구간 핀은 구간 이름·지역·박 수 안내. 지도 클릭 팝오버와는 서로 닫힌다.
- [x] 검증: `tsc --noEmit` · `npm test` 61/61(media 6 + geo 카테고리 1) · `check:sensitive` 0건 · `next build` · `opennextjs-cloudflare build` · `wrangler deploy` → 라이브 Playwright(PC 1440×900 + 모바일 390×844) 체크 44/44 통과 · pageerror 0 · console error 0 · 가로 넘침 0px · 스크린샷 19장(`downloads/travel-project-v4/`).
  - 실측: 2400×1600 EXIF JPG → 1600×1067 WebP(7.9KB), `image/webp` 200·`immutable`·ETag·304, EXIF 문자열(`Exif`·`SecretCam`·`GPS-LEAK`) 0건, 교체 후 이전 URL 404, 커버 빼기 후 404, 415·413 응답, 글 삭제 후 R2 객체 404.

---

## 0. 사용자 확정 7대 컨셉 → 현재 상태

| # | 컨셉 (원문 요지) | V2 구현 위치 | 상태 |
|---|---|---|---|
| 1 | 각 사용자가 들어와서 **내 여행을 설계하고 저장** (비용·루트·호텔예약·체크리스트 등) | `/app` 내 여행 대시보드(새 여행·샘플 복제·삭제·프로필) · 게스트 쿠키 세션 `tp_uid` · D1 `tp_profiles`/`tp_trips`/`tp_trip_options` · 자동 저장 `PUT /api/trips/[id]` | ✅ 1차 |
| 2 | **키포인트: 한눈에 보는 지도 동선** — 여행 전체가 한 페이지로 설계/요약 | `/app/trips/[id]` 기본 탭 **여행 지도**(`components/planner/OverviewTab.tsx`, V3 개편): 일차 칩+선택 일차 일정 카드 + Leaflet/OSM 지도(구간 번호 핀·선택 일차 일정 핀·경로선) + 하단 요약 바 + 지도 클릭 미니 팝오버 | ✅ V3 |
| 3 | **지도에서 검색하면서 / 검색창에서 서치하면서 설계** | `여행 지도` 탭 실시간 자동완성(300ms) → `GET /api/geo/search`(Photon+Nominatim+Open-Meteo·한글 별칭·순위 병합·D1 캐시·레이트리밋) → 결과 클릭 시 현재 일차에 핀+일정 저장 & 지도 `flyTo`. 지도 클릭 → `GET /api/geo/reverse` → 미니 팝오버에서 추가 | ✅ V3 |
| 4 | **비용 관리** | `components/planner/BudgetTab.tsx` + `lib/budget.ts` + `/api/trips/[id]/expenses`: 예산 vs 실지출·잔액, 통화 환산(KRW/AUD/EUR 등 추가·삭제), 카테고리별·일자별·결제자별 합계, **인원별 N빵**, 결제 여부(paid) 체크, 더치페이 정산, 카테고리 추가·삭제 | ✅ 1차 |
| 5 | 원본 **MVP HTML 기능 전부 지원** | §1 전수 대조표 참고 — 핵심 6탭+예산 페이지 기능 대부분 완료. 드래그 정렬·태그 메모·JSON 내보내기·오늘 강조 등은 백로그(V2-10·11·12·13·14) | 🔶 대부분(1차) |
| 6 | 설계한 여행 **전체 공유**(개인정보 자동 제외) | 헤더 `공유` 버튼 → `components/planner/ShareModal.tsx`(ShareTab + 동선 지도 이미지 저장 InfographicStudio) + `/api/trips/[id]/share` + `/s/[token]`(읽기 전용 한 페이지) · `lib/share.ts` 화이트리스트 + `redactDeep` 마스킹 · 공유 ON/OFF(꺼도 토큰 유지) · 복사 버튼 | ✅ V3 |
| 7 | 여행별 **블로그 글 무제한 생성 + 개별 공유** | `여행기` 탭(`components/planner/JournalTab.tsx` = PostsTab + 접힌 PublishTab) + `tp_posts` + `/api/trips/[id]/posts(/[postId])` + `/blog` · `/blog/[tripSlug]` · `/blog/[tripSlug]/[postSlug]`: 임시저장/공개, slug 개별 URL, 시리즈 내비(이전·다음·목록), 제휴 대가성 문구 배지, 마크다운 렌더(`lib/markdown.ts`), 공개 시 민감정보 마스킹 | ✅ V3 |

### 이번 1차에서 추가로 넣은 것
- **안(Option) 복제/비교/전환**: `tp_trip_options`, `POST/PATCH/DELETE /api/trips/[id]/options`, 플래너 헤더의 안 칩·`+ 안 복제`·`안 비교` 표.
- **예약 민감정보 분리 저장**: `tp_booking_secrets`, `PUT/GET/DELETE /api/trips/[id]/bookings/[bookingId]/secret` (일반 목록·공유·블로그 경로에서는 조회하지 않음).
- **Google Maps 어댑터 인터페이스**: `lib/geo.ts` `GeoProvider` + `createGoogleProvider(key)` — 환경변수 `GOOGLE_MAPS_API_KEY`만 넣으면 프록시가 Google Places/Geocoding으로 자동 전환(현재는 무료 OSM).
- **OpenNext/Workers 대응**: `next.config.ts` `/api/*`·`/s/*` 비공개 헤더, `robots.txt` `/s/` 차단, `sitemap`·`llms.txt`에 `/blog` 안내.

---

## 1. 원본 MVP HTML 기능 전수 대조 체크리스트

원본: `attachments/2026-12-26/멜버른 7박 8일 · 여행 플래너-66fc7a83109f403b93861c1a63f2d65d.html` (단일 HTML 110KB, 탭 `days/map/bookings/checks/budget/info` + `#money` 예산 페이지, `plans[]` 다안, 하드코딩 벡터지도 `PLACES` 34곳).

상태 표기: **완료** = V2 라이브에서 동작 / **1차 구현** = V2에서 새로 만들었거나 원본과 다르게 대체 / **다음 차수** = 백로그 ID 참조.

### 1.1 여행 메타 · 저장 · 불러오기
| 원본 기능 (근거) | V2 위치 | 상태 |
|---|---|---|
| 여행 제목·부제·기간·한 줄 소개·참고문 (`trip.title/subtitle/startDate/endDate/tagline/note`) | 플래너 헤더 + `/api/trips/[id]` PATCH | 완료 |
| `state` JSON 구조 (schema 1, trip/fx/days/stays/bookings/checklists/budget/expenses/sources/segments/transfers/flights/parties/affiliates/publication/hero/hubIntro) | `lib/types.ts` 그대로 사용 + `lib/importer.ts` | 완료 |
| HTML/JSON 파일에서 불러오기 (`state` 파싱·민감정보 마스킹 미리보기) | 랜딩 `components/Importer.tsx` → `POST /api/trips {template:'import'}` → D1 저장 | 완료 |
| JSON 붙여넣기 | 랜딩 Importer "JSON 붙여넣기" | 완료 |
| JSON 복사(내보내기) · 원본으로 되돌리기 (`JSON 복사`, `원본으로 되돌리기`) | — | 다음 차수 **V2-12** |
| localStorage 대신 서버(D1) 저장 | V2: D1 저장 + localStorage는 오프라인 미러 | 1차 구현 |
| 저장 표시(`savedAt`) | 플래너 우상단 `D1에 저장됨 · 자동 저장 HH:MM:SS` | 완료 |

### 1.2 일정(days) 탭
| 원본 기능 (근거) | V2 위치 | 상태 |
|---|---|---|
| 일차 칩/목록 이동 (`D1 · 2/19(금)`) | `DaysTab.tsx` 날짜 칩 + 한눈에 좌측 타임라인 | 완료 |
| 일차 제목·요약·동선·숙소·식사 후보(food)·도입부 편집 | `DaysTab.tsx` (food 포함) | 완료 |
| 일정 항목 타임라인: 시간·내용·개인 메모·공개 메모·완료 체크·삭제 | `DaysTab.tsx`, 한눈에 인라인 편집 | 완료 |
| `+ 일정 추가` | `DaysTab.tsx`, 한눈에 `+ 일정 한 줄 추가` | 완료 |
| 일정 항목을 지도 핀으로 추가(검색·지도 클릭) | 한눈에 탭 검색/역지오코딩 → item `lat/lng/placeName/address` | 1차 구현(원본은 고정 `PLACES`만) |
| 일정별 지출 연결 (`item.exp` → `+ 지출 버튼`, `₩ … · N건`) | 비용 탭은 `dayId` 연결까지 지원, 항목별 버튼은 없음 | 다음 차수 **V2-14** |
| 메모·팁 (`tips[]` 제목·내용·공개 여부) | `DaysTab.tsx` 팁 목록 | 완료 |
| 태그된 메모 (`@사람` 태그 chips, `h2 태그된 메모`) | — (스펙상 Phase 2 소셜) | 다음 차수 **V2-13** |
| 드래그 정렬(일정·팁·숙소·예약·체크) | — | 다음 차수 **V2-10** |
| 오늘 강조(`todayIdx`), 여행 중 모드 | D-day 표시만 있음 | 다음 차수 **V2-11** |
| `+ 날짜 추가` (일차 늘리기) | 새 여행은 기간만큼 자동 생성, 기존 여행 날짜 추가 UI 없음 | 다음 차수 **V2-11** |

### 1.3 지도(map) 탭
| 원본 기능 | V2 위치 | 상태 |
|---|---|---|
| 하드코딩 벡터지도 `PLACES` 34곳·`PLACE_RULES`·해안선 폴리곤 | — (스펙 §1.4 "버릴 것") → **실제 OpenStreetMap 지도(Leaflet)** 로 대체 | 1차 구현(대체) |
| 지도 위 구간/일정 핀 + 날짜별 동선 (`D1 동선`, `동선전체`) | 한눈에 탭: 구간 번호 핀 + 선택 일차 일정 핀·경로선(`components/TripMap.tsx`) | 1차 구현 |
| 지도 줌 +/− · 전체 보기(⤢) | Leaflet 기본 줌 컨트롤 + 핀에 맞춤(fitBounds) | 완료 |
| 지도 클릭으로 장소 지정 (`지도에 없음 · 눌러서 장소 지정`) | 지도 클릭 → 역지오코딩 → 이름 확인 → 일차에 추가 | 1차 구현 |
| 장소 이모지·카테고리·장소 목록 (`PLACES[pk].e`) | `OverviewTab.tsx` 검색 결과 한글 카테고리 배지(`classifyPlace`) · 핀 클릭 상세 팝업(시간·메모 수정·일정에서 빼기) — V2-09 | 완료 |
| 상단 "한눈에/전체" 토글 (`한눈에전체`) | 한눈에 탭이 상시 전체 요약 제공 | 완료 |
| 동선지도 인포그래픽 스튜디오(템플릿·PNG) | `MapTab` → `InfographicStudio` (1차 MVP 그대로) | 완료 |

### 1.4 예약(bookings)·체크리스트(checks)·숙소·예약 현황
| 원본 기능 | V2 위치 | 상태 |
|---|---|---|
| 예약 3상태(미확인→진행 중→완료) 토글, 우선순위 1~3, 날짜 라벨, 비공개 메모, 삭제 | `BookingsTab.tsx` | 완료 |
| 예약 필터 전체/남은 것/완료 | `BookingsTab.tsx` 칩 | 완료 |
| `+ 예약 항목 추가` | `BookingsTab.tsx` | 완료 |
| 예약 민감정보(원본엔 없음 → V2 추가): PNR·확인번호·체크인 코드·탑승객 영문명·전화·비밀 메모 분리 저장 | `BookingsTab` 🔒 details → `tp_booking_secrets` API | 1차 구현 |
| 체크리스트 묶음 추가/이름 변경/삭제, 항목 추가/체크/삭제, 진행률, 공개 체크리스트 토글, 묶음 초기화 | `ChecksTab.tsx` | 완료 |
| 숙소 추가/편집/삭제, 기간·박 수, 지역, 공개 별칭·특징·메모·공개 포함 | `StaysTab.tsx` | 완료 |

### 1.5 예산(`#money`) 페이지
| 원본 기능 (`h2 항목별`, `h2 날짜별`, `h2 사람별 결제`, `h2 전체 지출 내역`, `환율 설정`, `+ 일정 외 지출`) | V2 위치 | 상태 |
|---|---|---|
| 카테고리별 계획(만원 입력)·진행바·초과 빨강·메모 | `BudgetTab.tsx` | 완료 |
| `+ 예산 항목 추가`(카테고리 추가) | V2에 추가(이름·삭제) | 완료 |
| 지출 추가(이름·금액·통화·카테고리·결제자·날짜) | `BudgetTab.tsx` | 완료 |
| 일정 외 지출(dayId 없음) / 일차별 선택 | 지출 폼 `일차` select | 완료 |
| 통화 환산(`fx{AUD:900}`) · 환율 설정 | 환율 목록 편집 + 통화 추가/빼기 + AUD 빠른 환산 | 완료 |
| 일자별 지출 합계 | V2에 추가(일차별 + 일정 외) | 완료 |
| 사람별 결제 + 더치페이 정산(`settle`) | `BudgetTab.tsx` + `lib/settle.ts` | 완료 |
| 전체 지출 내역(`h2 전체 지출 내역`) | `BudgetTab.tsx` 지출 내역 목록 | 완료 |
| **결제 여부 체크(V2 추가)** | 지출 행 `✓ 결제완료 / ○ 미결제` 토글 + 미결제 합계 | 1차 구현 |
| **인원별 N빵(V2 추가)** | 여행 인원 입력 + 1인당 계획/지출/결제완료분 | 1차 구현 |
| 예산 메모(`budgetNote`) | `BudgetTab.tsx` | 완료 |

### 1.6 숙소·공식 링크·자유 메모·데이터 안내(`info` 탭)
| 원본 기능 | V2 위치 | 상태 |
|---|---|---|
| 공식 링크 `sources[]` 추가/목록/삭제 | 데이터는 유지(임포터 건수 표시), 편집 UI 없음 | 다음 차수 **V2-13** |
| 자유 메모 `memo`(비공개) | `trip.privateMemo` 필드만 유지, UI 없음 | 다음 차수 **V2-13** |
| 정보/데이터 탭(`h2 데이터`, JSON 복사/붙여넣기) | Importer JSON 붙여넣기만 있음 | 다음 차수 **V2-12** |
| 동선지도 인포그래픽·시리즈 발행(MVP 고유) | `MapTab`(인포그래픽 스튜디오)·`PublishTab`·공개 허브/일차 페이지 | 완료 |

### 1.7 V2 신규 (원본에 없던 것)
| 항목 | 상태 |
|---|---|
| 게스트→프로필(핸들·표시 이름·비공개 이메일) — `tp_profiles`, `/api/profile`, `/app` 프로필 카드 | 완료 |
| 내 여행 목록·새 여행 만들기·샘플 복제·삭제 — `MyTrips.tsx`, `/api/trips` | 완료 |
| 안(Option) 복제·비교·전환 — `tp_trip_options` | 완료 |
| 한눈에 마스터 뷰(타임라인+지도+요약 바) | 완료 |
| 장소 검색 프록시 + 캐시 + 레이트리밋 + Google 어댑터 | 완료 |
| 여행 전체 공유 `/s/[token]` + 자동 제외/마스킹 + ON/OFF | 완료 |
| 여행별 블로그 글 무제한 CRUD + `/blog/[tripSlug]/[postSlug]` + 시리즈 내비 + 대가성 문구 | 완료 |
| 예약 민감정보 분리 D1 저장(`tp_booking_secrets`) | 완료 |
| D1 실제 API: `/api/trips`, `/api/trips/[id]`, `/items`, `/bookings`(+secret), `/expenses`, `/checklist`, `/posts`(+`/cover`), `/options`, `/share`, `/api/geo/search|reverse`, `/api/profile`, 공개 이미지 `/media/[...key]` | 완료 |

---

## 2. 백로그 큐 (다음 실행부터 위에서부터 1~2개)

### 이번 1차 완료
- [x] **V2-01** D1 실제 저장·불러오기 API + 게스트 세션/프로필 + 내 여행 목록·새 여행 만들기 (2026-12-26 1차)
- [x] **V2-02** 한눈에 보는 한 페이지 마스터 뷰(좌 타임라인 + 우 지도 + 하단 요약 바 + 일차 인라인 편집) (2026-12-26 1차)
- [x] **V2-03** 검색창·지도 클릭으로 실제 장소 검색(Nominatim 프록시·캐시·레이트리밋) → 일차·시간에 핀/일정 저장 (2026-12-26 1차)
- [x] **V2-04** 비용 관리 고도화(예산 vs 지출·통화 환산·카테고리/일자/결제자별·N빵·결제 여부·카테고리 추가/삭제) (2026-12-26 1차)
- [x] **V2-05** 여행 전체 공유 `/s/[token]`(개인정보 자동 제외·마스킹·복사·ON/OFF) (2026-12-26 1차)
- [x] **V2-06** 여행별 블로그 글 무제한 CRUD + 임시저장/공개 + 개별 공유 `/blog/[tripSlug]/[postSlug]` + 시리즈 내비 + 대가성 문구 (2026-12-26 1차)
- [x] **V2-07** 안(Option) 복제·비교·전환 (2026-12-26 1차)

### 다음 우선순위 (미완료)
- [x] **V2-08** 블로그 글 **커버 이미지 업로드(R2)** — `MEDIA_PUBLIC` 버킷, 브라우저 1600px WebP·EXIF 제거, `POST/DELETE /api/trips/[id]/posts/[postId]/cover`, 공개 서빙 `/media/[...key]`, 공개 글 대표 이미지·og:image·twitter:image·JSON-LD·목록 카드, 교체/삭제 시 R2 고아 정리 (2026-12-27 2차)
- [x] **V2-09** 지도·검색 UX 강화 — 검색 결과 한글 카테고리 배지(`classifyPlace`) + 핀 클릭 상세 팝업(이름·카테고리·시간/메모 수정·일정에서 빼기) (2026-12-27 2차 · V3 자동완성·flyTo·미니 팝오버·핀 아이콘·요약 바와 함께 완료)
- [ ] **V2-10** 드래그 정렬(일정·팁·숙소·예약·체크리스트) — HTML 프로토타입 패리티. 포인터 이벤트 기반, 모바일 동작 포함.
- [ ] **V2-11** 여행 중 모드 — 오늘 강조(`todayIdx`), "오늘 일정" 빠른 보기, `+ 날짜 추가`(기존 여행 기간 늘리기), 오늘 지출 빠른 기록.
- [ ] **V2-12** JSON 내보내기(복사/다운로드) + 원본 되돌리기 — 프로토타입·V2 왕복 호환, 민감정보 제외 옵션.
- [ ] **V2-13** 공식 링크(`sources`)·자유 메모(`privateMemo`, 비공개 표시 명확히)·태그 메모(`@사람` 간단 버전)·데이터 안내 탭 정리.
- [ ] **V2-14** 일정 항목별 지출 연결 — 일정 행에 오늘 지출 합계 칩 + `+ 지출` 버튼(비용 탭과 같은 데이터), 지출에 `itemId` 저장.
- [ ] **V2-15** 숙소 위치 검색·지도 핀 — 숙소에 좌표 추가(검색/지도 클릭), 숙소 핀을 구간 핀과 다른 모양으로 표시, 공유 페이지에도 반영.
- [ ] **V2-16** 공유 페이지 옵션 — 일차별 핀/경로 색 구분, 숙소 핀, "비용 공개" 선택(기본 합계만), 공유 만료·재발급.
- [ ] **V2-17** 블로그 고도화 — 목차(TOC), 예약 발행, 태그별 목록, 동적 `sitemap.xml`에 공개 글 포함, RSS.
- [ ] **V2-18** 공개 글·공유 페이지 OG 이미지 자동 생성(인포그래픽 모델 재사용) + 공유 카드 미리보기.
- [ ] **V2-19** 다기기 동기화 로그인(이메일 매직링크 또는 Google OAuth, 무료 범위) — 선택 과제, 비용·권한 검토 후.
- [ ] **V2-20** 인포그래픽 지도 배경 다국가 확장(이탈리아·일본 등 Natural Earth 클립 데이터) + 공개 글 대표 이미지 자동 삽입.
- [ ] **V2-21** 모바일 UX 다듬기 — 탭 가로 스크롤, 한눈에 카드 순서(지도 먼저/타임라인 먼저), 지도 높이, 하단 요약 바 가독성. (V3에서 탭 4개·모바일 지도 360px·요약 바 compact·가로 넘침 0px 반영; 남은 건 세부 폴리시)
- [ ] **V2-22** 성능·접근성 점검 — 공개 페이지·공유 페이지 캐시 정책, Lighthouse, 키보드 포커스·대비.
- [ ] **V2-23** API 통합 테스트 자동화 — 로컬 `wrangler` + miniflare D1로 전체 엔드포인트 회귀 스크립트(현재는 단위 테스트 49개 + 라이브 Playwright).

---

## 3. 구조 메모 (다음 차수 개발자가 먼저 읽을 것)

- **DB 마이그레이션**: `db/migrations/0001_init.sql`(기존 32테이블, 공개 스냅샷용 DDL) + `0002_v2.sql`(V2 앱이 실제로 쓰는 `tp_*` 6테이블). 원격 적용 완료.
  - `tp_profiles`(게스트 세션) · `tp_trips`(활성 안 `state_json`, slug, share_token/enabled) · `tp_trip_options`(안) · `tp_booking_secrets` · `tp_posts` · `tp_geo_cache`.
- **여행 문서 = TripState JSON** (`lib/types.ts`). 개별 REST 엔드포인트(`/items` `/bookings` `/expenses` `/checklist`)는 문서 안의 배열을 읽고 고쳐 `tp_trips.state_json`과 활성 `tp_trip_options.state_json`에 함께 저장한다(`lib/trip-mutations.ts` 순수 함수 + `lib/server/store.ts`).
- **세션**: 쿠키 `tp_uid`(HttpOnly, SameSite=Lax, 1년) — `ensureProfile()`이 첫 요청에 게스트 프로필 생성. 소유자 확인은 모든 `/api/trips/*`에서 `getOwnedTripRow`.
- **PII 경계**: 공유(`lib/share.ts`)·블로그 공개 페이지(`redactSensitive` 후 마크다운 렌더)는 화이트리스트만 읽는다. `tp_booking_secrets`는 `GET /api/trips/[id]/bookings?secrets=1`(소유자)와 `.../secret` 경로에서만 조회.
- **지도**: `components/TripMap.tsx`(Leaflet 동적 import, divIcon 번호 핀, OSM 타일). 지도 로드가 비동기라 `ready` 상태가 올라오면 핀·경로를 다시 그린다(초기 로드 버그 수정 이력). `focus` prop(키가 바뀌면 `flyTo`)으로 검색 결과 위치로 이동.
- **검색(V3)**: `app/api/geo/search/route.ts` → `lib/geo.ts` `searchPlaces`(Google 키 없으면 `searchMulti`). Photon(원문+번역문)·Nominatim(번역문 우선, 0건이면 원문)·Open-Meteo(원문) 병렬 호출 → `rankAndMerge`(유형·이름·importance·near·한글 가점, 근접 중복 병합). 별칭 사전은 `lib/geo.ts` 상단 `KOREAN_PLACE_ALIASES`·`KOREAN_PLACE_WORDS`. D1 캐시 TTL(검색 7일·역지오 30일), 캐시 키 접두사 `s3:`, IP당 30회/분 레이트리밋, Nominatim 초당 1회 간격 가드, 타임아웃 5.5초.
- **검증 스크립트**: `downloads/travel-project-v3/verify-v3-live.py`(라이브 PC+모바일, pageerror/console error 0 체크, 스크린샷 25장, 끝에 검증용 여행 DELETE). 실행: `LD_LIBRARY_PATH=/workspace/.local/chrome-deps/extract/usr/lib/x86_64-linux-gnu:$LD_LIBRARY_PATH python3 downloads/travel-project-v3/verify-v3-live.py` (V2 것은 `downloads/travel-project-v2/verify-v2-live.py` — 구 UI 기준이라 현재 셀렉터와 다름)
- **배포**: `cd travel_project && npx opennextjs-cloudflare build && CLOUDFLARE_API_TOKEN=$CLOUDFLARE_TRAVEL_API_TOKEN CLOUDFLARE_ACCOUNT_ID=85f3233a755ca20261742bdf3a5302b6 npx wrangler deploy` (node PATH: `/workspace/.tools/node-v22.14.0-linux-x64/bin`).
- **테스트**: `npm test` (61개: sensitive · settle · affiliate · importer · model-public · share · markdown · budget · mutations · posts · media 6 · geo 11), `npm run check:sensitive`.
- **커버 이미지(V2-08)**: `lib/media.ts`(순수: `sniffImageMime`·`makeCoverKey`·`isSafeMediaKey`·`coverKeyFromUrl`·`publicCoverUrl`·`MAX_COVER_UPLOAD_BYTES` 5MB), `lib/server/r2.ts`(`getMediaBucket` → env.MEDIA_PUBLIC, `deleteMediaObjectBestEffort`), `app/api/trips/[id]/posts/[postId]/cover/route.ts`(POST multipart `file` / DELETE), `app/media/[...key]/route.ts`(GET/HEAD 공개 서빙, immutable·ETag·304), `components/planner/CoverUploader.tsx`(드래그앤드롭·리사이즈·WebP·EXIF 제거). 글 `cover_url` 은 `/media/covers/<trip>/<post>/<hex>.<webp|png|jpg>` 또는 http(s) 만 허용(`lib/posts.ts` `isAllowedCoverUrl`).
- **카테고리·핀 팝업(V2-09)**: `lib/geo.ts` `classifyPlace({category,osmKey})` → `{key,label}` · `GeoPlace.osmKey`. `TripMap` `onPinClick(pinId)` + divIcon `data-pin-id`. `OverviewTab` 상태 `selectedPinId`(item-…/seg-…), 팝업 `pin-detail-popup`·`pin-popup-time`·`pin-popup-note`·`pin-popup-remove`·`pin-popup-close`·`pin-popup-name`·`pin-popup-category`; 배지 `place-category-badge`. 일정 항목 `ItineraryItem.category`.
- **커버 검증 스크립트**: `downloads/travel-project-v4/verify-v4-live.py`(+ 테스트 이미지 `cover-src.jpg`·`cover2.jpg`·`cover3.png`·`cover-bad.txt`) — PC+모바일 체크 44개, 페이지 콘솔 오류 없이 `ctx.request` 로 404/415/413 확인, 끝에 여행 DELETE.

---

## 4. 실행 로그

### 2026-12-27 2차 (V2-08 커버 이미지 · V2-09 카테고리 배지·핀 상세 팝업)
- V2-08: 브라우저 1600px WebP(EXIF 제거) → `POST /api/trips/[id]/posts/[postId]/cover` → R2 `MEDIA_PUBLIC` → `/media/[...key]` 공개 서빙. 공개 글 상단·og:image·twitter:image·JSON-LD·목록 카드 썸네일. 교체/빼기/글 삭제 시 고아 객체 정리.
- V2-09: 검색 결과 한글 카테고리 배지(관광·도시·동네·교통·공항 등) + 핀 클릭 미니 상세 팝업(시간·메모 수정 → 일정 카드 동기화·새로고침 유지, 일정에서 빼기).
- 검증: `tsc --noEmit` OK · `npm test` 61/61 · `check:sensitive` 0건 · `next build`·`opennextjs-cloudflare build` OK · `wrangler deploy`(Version `54ac9865-a468-424e-82c3-3f4f1b0d99e6`) · 라이브 Playwright 체크 44/44 통과 · pageerror 0 · console error 0 · 가로 넘침 0px · 스크린샷 19장 `downloads/travel-project-v4/`.
- 검증용 여행 2개·게스트 프로필 4개·글/커버는 정리(사용자 본인 여행 3개는 그대로 둠 — `u_39387a8bd23248e7` 소유는 손대지 않음).

### 2026-12-27 (V3 UX 전면개편 · 한글 검색)
- 10개 탭 → 4개(`여행 지도`·`비용`·`준비`·`여행기`) + `공유` 모달 + `기본안 ▾` 드롭다운. `OverviewTab` 개편, `PrepTab`·`JournalTab`·`ShareModal` 추가. 기존 Stays/Bookings/Checks/Budget/Posts/Publish/Share 컴포넌트·API·데이터 그대로 재사용.
- `/api/geo/search`: Photon+Nominatim+Open-Meteo 멀티 프로바이더 + 한글 별칭 번역 + 점수·병합. 라이브 한글 테스트 13종 모두 정확(이전: 11종 중 6종 0건·성수동 오답).
- 검증: `tsc --noEmit` OK · `npm test` 55/55 · `check:sensitive` 0건 · `next build`·`opennextjs-cloudflare build` OK · `wrangler deploy`(Version `d0973593-80dd-489e-9fd9-cff530f28180`) · 라이브 Playwright pageerror 0 · console error 0 · 체크 37/37 통과(정보 11) · 가로 넘침 0px · 스크린샷 25장 `downloads/travel-project-v3/`.
- 검증용 여행 2개·게스트 프로필 13개는 API 삭제·D1에서 정리(사용자 본인의 여행 `로로`·`멜버른 7박 8일`은 그대로 둠).

### 2026-12-26 (1차 구현·배포)
- V2-01 ~ V2-07 구현 → 마이그레이션 `0002_v2.sql` 원격 적용 → `wrangler deploy` (`travel.mmiinngg.com`).
- 검증: `tsc --noEmit` 통과 · `npm test` 49/49 · `check:sensitive` 의심 0건 · Next/OpenNext 빌드 성공.
- 라이브 Playwright(PC 1440×900 + 모바일 390×844): pageerror 0 · console error 0 · 체크 19/19 통과(새 여행 생성·검색 추가·새로고침 유지·지도 클릭 추가·안 복제/비교/전환·지출 추가·결제 토글·글 공개·공유 켜기·공개 글 PII 마스킹·공유 페이지 PII 제외·샘플 복제·모바일 가로 넘침 0px). 스크린샷 `downloads/travel-project-v2/` 15장.
- API 스모크(curl): trips/items/expenses/checklist/bookings/secret/posts/share/geo search·reverse 모두 200/201.
