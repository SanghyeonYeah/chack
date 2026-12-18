# 착(CHAK) 웹

NFC 키링으로 관광지·성지에서 도장(순례 인장)을 모으는 웹 서비스입니다.
로그인 없이 **키링 하나가 곧 내 기록**이고, 현장에서는 안드로이드 폰이 리더기가 됩니다.

- 순수 JavaScript (TypeScript 없음) + React 19 / Next.js 15 App Router
- Supabase (Postgres · 관리자 로그인 · 사진 저장소) + Vercel (도쿄 hnd1)
- 기준 문서: `docs/CHAK_기획서_v1.0.pdf` · 결정 기록: `docs/DECISIONS.md` · 구현 정리: `docs/IMPLEMENTATION.md`

---

## 1. 서비스 구성과 주소

저장소 1개, 앱 1개로 **두 웹**을 운영합니다. 접속한 주소(호스트)를 보고 어느 웹인지 정합니다.

| 웹 | 용도 | 배포 주소 (임시) | 로컬 주소 |
|---|---|---|---|
| 관광 (tour) | 관광지 도장, 포인트 | `chack-gamma.vercel.app` | `http://tour.localhost:3000` |
| 순례 (pilgrim) | 성지 순례 인장, 포인트·판매 요소 없음 | `chack-pilgrim.vercel.app` | `http://pilgrim.localhost:3000` |

### 주소 판별 규칙 (`middleware.js`, `lib/service.js`)
1. `TOUR_HOSTS` / `PILGRIM_HOSTS` (쉼표 구분, 포트 제외)에 있으면 그 웹
2. 없으면 `pilgrim.` / `tour.` 로 시작하는 서브 도메인으로 판별
3. 그래도 없으면 `DEFAULT_SERVICE` (Vercel 미리보기 주소 등)

- 사용자 화면은 `/regions` → 내부적으로 `/tour/regions` 처럼 rewrite 됩니다. `/tour/...` 를 직접 치면 404.
- `/admin`, `/super`, `/reader`, `/dev`, `/api` 는 rewrite 없이 두 주소 모두에서 열립니다. 관리자가 어느 웹 데이터를 보는지는 **로그인한 계정의 서비스**로 정해집니다.
- 각 목록의 **첫 번째 호스트가 키링에 굽는 정식 주소**입니다(`/k/코드`, 다른 웹 키링 자동 이동에 사용). 순서를 바꾸지 마세요.
- 실제 도메인이 정해지면 예: `tour.chak.kr` / `pilgrim.chak.kr` 를 각 목록 맨 앞에 넣고 Vercel Domains, 카카오 사이트 도메인에도 추가합니다.

---

## 2. 화면 (경로 · 화면 ID · 기능)

### 2.1 사용자 화면 (두 웹 공통 파일, `lib/terms.js` 로 문구 분기)

| 경로 | 화면 ID | 기능 |
|---|---|---|
| `/` | T-U-01·02 / P-U-01 | **관광:** 포털형 홈 (헤더 · 배너 슬라이더 · 퀵 메뉴 · 추천 여행 코스). 소개는 [사용법]을 눌렀을 때만<br>**순례:** 성경 구절(30초 페이드, 밀면 다음) · 첫 방문 안내 3줄 · 퀵 메뉴 · 순례 성지 |
| `/regions` | T-U-03 / P-U-02 | 도 → 시·군 선택, 지역별 관광지 수 · 내 완료율 |
| `/sites` | T-U-04 / P-U-03 | 관광지 목록, 이름+별칭 검색(관광만), 가까운 순 정렬(위치 허용 시) |
| `/sites/[id]` | T-U-05 / P-U-04 | 관광지 상세, 카카오맵(지점 번호 + 관리자가 그린 경로), 길찾기, 지점 목록, 신부님(순례) |
| `/sites/[id]/cp/[cpId]` | T-U-06 / P-U-05 | 지점 상세, 이전/다음 지점 |
| `/k/[code]` | 키링 진입 | 키링 확인 → 이 폰에 저장 → 미확인 완주 먼저 → `/me?via=nfc`. 다른 웹 키링이면 그쪽으로 이동 |
| `/me` | T-U-07 / P-U-06 | 내 기록: 관광지 → 날짜 → 지점 도장, NFC로 들어오면 오늘 도장 "따라락", **사진첩 미리보기**, 사진 바로 올리기, 키링 바꾸기(최대 5개) |
| `/me/photos` | T-U-07 / P-U-06 | **사진첩 갤러리** (딥 네이비, 1·2·3·4열 반응형, 장소별 필터) |
| `/me/visits/[visitId]` | T-U-09 / P-U-08 | 방문 추억: 사진 넘기기·삭제, 30일 지나면 "○○일 전…", 순례 메모 |
| `/me/visits/[visitId]/upload` | T-U-08 / P-U-07 | 사진 올리기(HEIC→JPG, 1600px 축소, 최대 3장), 순례 메모(500자) |
| `/me/complete/[completionId]` | T-U-10 / P-U-09 | 완주 연출(도장 쾅 → 포인트 카운트업 → 보너스·뱃지), 순례는 차분하게·포인트 없음 |
| `/me/nearby?site=` | T-U-11 | 방금 완주한 곳 근처 미완주 관광지 5곳 |
| `/me/profile` | T-U-12 / P-U-09 | 포인트 내역, 지역 완료율, 뱃지 |
| `/privacy` | — | 개인정보 안내 |

하단 메뉴: 관광 = 홈 · 관광지 · 내 기록 · 내 정보 (청록) / 순례 = 홈 · 성지 · 순례 수첩 · 내 기록 (남색)

### 2.2 현장 리더 (`/reader`, 안드로이드 크롬 + HTTPS)

| 화면 | 기능 |
|---|---|
| R-01 태그 대기 | 지점·관광지 이름, NFC 위치 안내, 온라인/오프라인·대기 건수, 화면 꺼짐 방지 |
| R-02 결과 | 도장 / 이미 받음 / 완주 / 오류별 색·문구, 비프음·진동, 2초(완주 3초) 뒤 복귀 |
| R-03 설정 | 오른쪽 위 모서리 3초 안에 5번 탭 → PIN 4자리 → 소속 확인, 재등록, 대기 전송, 소리 켜기/끄기 |

- 6자리 등록 코드로 기기 등록 (24시간 유효), 리더 토큰은 기기에만·서버엔 해시
- 같은 키링 10초 내 재감지 무시, 오프라인이면 IndexedDB 큐(최대 500건)에 저장 후 순서대로 재전송
- 1분마다 상태 보고(heartbeat), NTAG 424 칩이면 서명(picc/cmac)까지 전송

### 2.3 관리자 (`/admin`, PC 1280px 이상)

| 경로 | 화면 ID (관광 / 순례) | 기능 |
|---|---|---|
| `/admin/login`, `/admin/reset` | T-A-01 / P-A-01 | 이메일 로그인, 비밀번호 재설정 메일 |
| `/admin` | T-A-02 / P-A-02 | 대시보드 |
| `/admin/sites` | T-A-03 / P-A-03 | 관광지 등록·수정·삭제(기록 있으면 비공개 안내), 대표 좌표 지도 찍기 |
| `/admin/checkpoints` | T-A-04 / P-A-04 | 지점 관리, 끌어서 순서 변경, 좌표 찍기, **[경로 그리기]** |
| `/admin/priests` | P-A-05 | 신부님 (동의 없으면 표시 불가) |
| `/admin/readers` | T-A-05 / P-A-06 | 리더 등록 코드 발급, 상태 |
| `/admin/tokens` | T-A-06 / P-A-07 | 키링 상태, 분실 키링 기록 이전 |
| `/admin/verses` | P-A-08 | 성경 구절 |
| `/admin/stats` | T-A-07 / P-A-09 | 일별 그래프, 단계별 퍼널 |
| `/admin/export` | T-A-08 / P-A-10 | CSV (엑셀 한글 BOM, 키링 코드 앞 4자리 가림, 사진·메모 제외) |
| `/admin/account` | T-A-09 | 기관 정보 · 비밀번호 |

기관 관리자는 **자기 기관 + 자기 웹** 데이터만 봅니다. 순례 메모·사진은 최고 관리자도 볼 수 없습니다.

### 2.4 최고 관리자 (`/super`)

| 경로 | 화면 ID | 기능 |
|---|---|---|
| `/super/orgs` | S-01 | 기관 · 관리자 계정 발급 |
| `/super/regions` | S-02 | 도 · 시·군, 활성/준비 중 |
| `/super/tokens` | S-03 | 키링 일괄 발급(CSV: 코드, `주소/k/코드`), 칩 UID 일괄 등록(해시로 저장) |
| `/super/stats` | S-04 | 전체 통계 |
| `/super/settings` | S-05 | 기본 포인트·배수, 순례 포인트, 포인트 교환, 사진 장수, UID 단독 도장 허용 |
| `/super/guard` | — | 틀린 코드로 막힌 IP 해제 |
| `/dev/reader-sim` | 개발 도구 | 가상 리더. `ENABLE_DEV_TOOLS=true` + 최고 관리자만 |

---

## 3. 핵심 규칙

- **도장 판정은 DB 함수 `record_stamp` 하나, 트랜잭션 하나**: 리더 확인 → 키링 확인 → 방문 → 완주 → 포인트·보너스·뱃지
- 중복은 DB UNIQUE 제약으로 막음: 하루 1회 `visits(키링, 지점, 날짜)`, 완주 1회, 포인트 사유별 1회, 뱃지 1회
- 날짜는 리더가 보낸 **실제 태그 시각의 서울 날짜** (5분 넘게 미래면 서버 시각)
- 완주 = 공개 지점 전부 1회 이상. 지점이 나중에 늘어도 완주 취소 없음
- 포인트: 완주 = 관광지 포인트(기본 100), 시·군 전체 = ×5, 도 전체 = ×10. 잔액은 원장 합계
- 순례는 포인트 설정이 꺼져 있으면 화면 어디에도 포인트 없음, 뱃지는 지급
- 키링 코드: 8자리, `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (헷갈리는 0·O·1·I·L 제외)
- 틀린 코드 반복 입력: 10회 5분 / 20회 10분 / 30회 30분 / 50회 24시간 차단 (IP 해시 기준)

## 4. 보안

| 항목 | 처리 |
|---|---|
| 칩 UID | DB·로그에 원문 없이 `HMAC-SHA256(CHIP_UID_KEY, UID)` 만 저장 |
| UID 만으로 도장 | 기본 금지 (S-05 스위치) |
| 복제 칩 | 처음 찍힌 UID 에 키링 고정, 다른 칩이면 `TAG_MISMATCH` |
| NTAG 424 DNA | 탭마다 바뀌는 AES-CMAC 서명(SUN) 서버 검증, 카운터 재사용 `REPLAYED` |
| 재전송 | `client_event_id` 로 한 번만 처리, 7일 넘은 태그 `TOO_OLD`, 리더당 1분 120건 |
| DB 직접 접근 | 브라우저(anon/authenticated) 권한 전부 회수. 모든 데이터는 서버 API 경유 |
| 관리자 API | 전부 `requireAdmin()` 확인, 다른 기관 데이터는 404 |
| 웹 | 다른 출처 쓰기 요청 403(CSRF), HSTS · X-Frame-Options · Referrer-Policy 등 보안 헤더 |
| 사진 | 비공개 버킷 `photos`, 1시간짜리 서명 URL |
| 업로드 파일 | 파일 앞 바이트로 형식 확인 → 서버가 다시 구워(재인코딩) 숨긴 데이터·EXIF·GPS 제거 → 버킷이 이미지 형식만 허용 |
| 입력값 | 보이지 않는 문자 제거, 이미지 칸은 저장소 경로만, CSV 수식 무력화 |
| 신뢰 모델 | **키링만 믿고(원 트러스트) 나머지는 제로 트러스트** — 요청마다 서버가 다시 확인 |

---

## 5. 디렉토리 구조

```
chack/
├─ middleware.js                  호스트 → tour/pilgrim 판별 + rewrite, API CSRF 차단
├─ next.config.mjs                보안 헤더, 관리 화면 검색 노출 차단
├─ vercel.json                    배포 지역(hnd1)
├─ .env.example                   환경변수 견본
├─ package.json                   스크립트 (아래 7장)
│
├─ app/
│  ├─ layout.jsx                  공통 레이아웃 (Wanted Sans, Material Symbols, data-service)
│  ├─ globals.css                 디자인 토큰 (관광 청록 / 순례 남색·아이보리, 다크 모드), 포털·갤러리 스타일
│  ├─ not-found.jsx
│  ├─ [service]/                  사용자 화면 (tour · pilgrim 공용)
│  │  ├─ page.jsx                 홈
│  │  ├─ regions/  sites/  sites/[id]/  sites/[id]/cp/[cpId]/
│  │  ├─ k/[code]/                키링 진입
│  │  ├─ me/                      내 기록 · photos · visits · complete · nearby · profile
│  │  └─ privacy/
│  ├─ reader/                     현장 리더 R-01~03 (ReaderApp.jsx, reader.css)
│  ├─ admin/                      관리자 (login, reset, (panel)/…)
│  ├─ super/                      최고 관리자 ((panel)/orgs, regions, tokens, stats, settings, guard)
│  ├─ dev/reader-sim/             가상 리더
│  └─ api/
│     ├─ reader/                  register · stamp · heartbeat
│     ├─ tokens/[code]/           키링 확인 · records · summary · photos · completions/[id]
│     ├─ visits/[id]/             방문 상세 · photos · note
│     ├─ sites/ · regions/ · verses/
│     ├─ admin/                   sites · checkpoints · priests · readers · tokens · verses · stats · export · upload …
│     ├─ super/                   orgs · admins · regions · tokens · tokens/uid · settings · stats · guard · sim
│     └─ health/                  연결 확인 (ENABLE_DEV_TOOLS 일 때만)
│
├─ components/
│  ├─ KakaoMap.jsx                지도 (번호 마커, 경로, 좌표 찍기, 내 위치)
│  ├─ user/                       Shell, TabBar, SiteCard, Stamp, CodeEntry, Onboarding, Home*, Upload/ServiceProvider
│  │  ├─ portal/                  홈 부품: PortalHeader, HeroSlider, QuickMenu, ContentSection, MediaCard, MenuSheet, Icon
│  │  └─ gallery/                 사진첩 카드 PhotoCard (+ 스켈레톤)
│  └─ admin/                      AdminNav, SiteForm, SitePicker, KakaoPicker, Charts, ui
│
├─ lib/
│  ├─ service.js · terms.js       웹 판별, 웹별 문구 사전
│  ├─ keyring-code.js · format.js · media.js
│  ├─ client/                     api(캐시), keyrings(localStorage), image(축소·HEIC)
│  ├─ reader/                     nfc(코드·SUN 추출), queue(IndexedDB), messages(R-02 문구)
│  ├─ server/                     http, auth, token, settings, storage, fields, admin-data, chip(UID 해시), sun(424 검증)
│  ├─ crypto/cmac.mjs             AES-CMAC (RFC 4493)
│  └─ supabase/                   admin(서버 전용 secret key), browser(관리자 로그인용)
│
├─ supabase/
│  ├─ migrations/
│  │  ├─ 0001_schema.sql          테이블 · 제약 · 사진 3장 트리거
│  │  ├─ 0002_functions.sql       도장 · 리더 등록 · 키링 발급 · 분실 이전 · 코드 차단
│  │  ├─ 0003_rls.sql             RLS · 저장소 버킷
│  │  ├─ 0004_seed.sql            시연 데이터 ([임시])
│  │  ├─ 0005_admin.sql           관리자 통계 · 대시보드
│  │  ├─ 0006_user.sql            사용자 화면 조회 함수
│  │  ├─ 0007_security.sql        UID 해시 · SUN · 재전송 방지 · 권한 회수
│  │  ├─ 0008_route.sql           관광지 경로(route_path)
│  │  └─ 0009_storage.sql         저장소 형식·용량 잠금
│  └─ queries/check.sql           확인용 쿼리 (등록 코드, 키링 코드, 최근 도장 …)
│
├─ scripts/
│  ├─ create-super-admin.mjs      최고 관리자 계정 생성
│  ├─ hash-chip-uids.mjs          기존 UID 원문 → 해시
│  └─ sdm-key.mjs                 424 칩별 파생 키 출력
│
├─ public/reader-sw.js            리더 화면 오프라인 캐시
├─ tests/                         Vitest + PGlite(메모리 Postgres) 통합 테스트
├─ design/                        디자인 문서
└─ docs/                          기획서, DECISIONS.md, IMPLEMENTATION.md
```

---

## 6. 환경변수 (`.env`, Vercel 두 프로젝트 모두)

| 이름 | 설명 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 주소 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 공개 키 (관리자 로그인용) |
| `SUPABASE_SECRET_KEY` | **서버 전용** secret key. 저장소·대화창에 올리지 말 것 |
| `NEXT_PUBLIC_KAKAO_MAP_JS_KEY` | 카카오 **JavaScript 키**. 카카오 콘솔에 사이트 도메인 등록 필요 |
| `TOUR_HOSTS` / `PILGRIM_HOSTS` | 웹별 호스트 목록 (쉼표, 포트 제외, 첫 번째 = 정식 주소) |
| `DEFAULT_SERVICE` | 목록에 없는 주소일 때 쓸 웹 (`tour`) |
| `IP_HASH_SALT` | IP 해시용 임의의 긴 문자열 |
| `CHIP_UID_KEY` | 칩 UID 해시 키 (32자 이상). **한 번 정하면 바꾸지 말 것** |
| `SDM_META_KEY` / `SDM_FILE_KEY` | NTAG 424 키 (hex 32자). 424 칩을 안 쓰면 비움 |
| `SDM_FILE_KEY_DIVERSIFY` | `true` 면 칩마다 파생 키 |
| `ENABLE_DEV_TOOLS` | `true` 일 때만 `/dev/reader-sim`, `/api/health` |
| `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` | `npm run admin:create` 에서만 사용 (Vercel 엔 불필요) |

`NEXT_PUBLIC_` 값은 빌드 때 코드에 들어가므로 바꾸면 **다시 배포 / dev 재시작**이 필요합니다.

---

## 7. 설치 · 실행

1. Node.js 20.6 이상에서 `npm install`
2. `.env.example` 을 `.env` 로 복사해 값 입력
3. Supabase SQL Editor 에서 `supabase/migrations/0001` → `0009` 순서대로 실행
4. `npm run admin:create` → 최고 관리자 계정 (비밀번호를 비우면 임시 비밀번호가 한 번 표시됨)
5. UID 원문이 남아 있던 DB 라면 `npm run uid:hash`
6. `npm run dev` → http://tour.localhost:3000 , http://pilgrim.localhost:3000
   (안 열리면 hosts 파일에 `127.0.0.1 tour.localhost pilgrim.localhost`)

| 스크립트 | 하는 일 |
|---|---|
| `npm run dev` / `build` / `start` | 개발 서버 / 빌드 / 실행 |
| `npm run admin:create` | 최고 관리자 생성 |
| `npm run uid:hash` | `tokens`·`stamp_logs` 의 UID 원문을 해시로 바꾸고 원문 삭제 (여러 번 돌려도 안전) |
| `npm run sdm:key -- <UID>` | 424 칩에 구울 파생 키 출력 |
| `npx vitest run` | 테스트 (Supabase 없이 메모리 DB) |

## 8. 배포 (Vercel)

1. GitHub 저장소를 Vercel 프로젝트 **2개**(tour, pilgrim)에 연결 — 같은 저장소, 같은 코드
2. 각 프로젝트 Settings → Domains 에 해당 웹 주소
3. Settings → Environment Variables 에 6장의 값 (두 프로젝트 같은 값, `SUPER_ADMIN_*` 제외)
4. 카카오 개발자 콘솔 → 내 애플리케이션 → 플랫폼 → Web → 사이트 도메인에 배포 주소 등록, 카카오맵 사용 설정 켜기 (로컬에서 지도까지 보려면 로컬 주소도 추가)
5. Supabase 무료 플랜은 오래 안 쓰면 일시 중지됨 → 대시보드에서 Restore

---

## 9. 시험 방법

### 시험용 키링
- 시연 데이터에 관광 20개 · 순례 20개가 있음:
  `select service, code, status from public.tokens order by service, created_at;`
- 새로 필요하면 `/super/tokens` 에서 발급 (CSV)
- 브라우저에서 `/k/코드` 를 열면 키링을 폰에 댄 것과 같음. 또는 내 기록의 코드 입력 칸

### 리더 없이 도장
1. `.env` 에 `ENABLE_DEV_TOOLS=true` → dev 재시작
2. 최고 관리자로 로그인 → `/dev/reader-sim`
3. 지점 고르고 키링 코드 입력 → 실제 리더와 같은 API 로 도장. 태그 시각 지정 가능(7일 이내)

### 실제 기기 (안드로이드 크롬 + HTTPS 배포 주소)
1. NFC Tools 앱으로 시험용 칩에 `https://<배포 주소>/k/<코드>` URL 기록
2. `/reader` → 등록 코드 입력 → [리더 시작] → 키링 태그 → "도장 쾅!"
3. 10초 뒤 같은 키링 → "오늘은 이미 도장을 받았어요"
4. 와이파이 끄고 태그 → "저장했어요!" → 켜면 자동 전송, `tagged_at` 은 실제 태그 시각

### 문제가 생기면
- 화면에 "SERVER_ERROR" → 개발 모드에서는 브라우저 Network 탭의 응답 `detail` 에 원인이 나옴. 운영은 Vercel → Logs 의 `[api]` 줄
- 지도가 안 뜸 → 카카오 사이트 도메인 미등록일 가능성 (`domain mismatched` 401)
- 모든 데이터가 안 뜸 → Supabase 프로젝트 일시 중지 / 주소 확인
