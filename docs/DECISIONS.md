# 결정 기록 (기획 ↔ 개발 합의)

| ID | 결정 |
|---|---|
| A1 | 기존 코드 없음, 새 프로젝트, 단계별 전달 |
| A2 | Next.js + Supabase + Vercel. 보조 DB는 두지 않음(Supabase=PostgreSQL) |
| A3 | 저장소 1개, 접속 주소로 tour/pilgrim 판별, Supabase 1개(public + service 칸 + RLS, 내부용 private 스키마) |
| A4 | 도메인 미정 → 임시 주소. 키링에 주소 기록(S-03 CSV)은 도메인 확정 후 |
| A5 | CHAK 전용 DESIGN.md 2종(design/), 시안은 개발자 초안(D2-a), 무료 폰트(D2-b), 접근성 기준 필수(D2-c) |
| A6 | 카카오맵 JavaScript 키, 환경변수 NEXT_PUBLIC_KAKAO_MAP_JS_KEY |
| A7 | 시연 데이터: 아산 2곳(현충사·외암민속마을) + 천안 1곳(임시), 임시 성지 1곳(아산), 좌표는 "임시" 표시 |
| B1 | 관광지 완주 = 관광지별 값(비면 전체 기본값). 시·군 보너스 = 전체 기본값×5, 도 보너스 = ×10 |
| B2 | 분모 = 공개 + 공개 지점 1개 이상 관광지. 받은 보너스·뱃지 유지, 재지급 없음(UNIQUE) |
| B3 | T-U-07은 관광지 안에서 날짜별 묶음. 사진은 그날 방문(visit)에 붙음. 완주한 관광지를 다른 날 재방문하면 "다시 오셨네요! ○○ 방문을 기록했어요 · 현충사 완주 ✔" |
| D5 | 미완주 관광지를 다른 날 재방문하면 "다시 오셨네요! ○○ 방문을 기록했어요 · 현충사 3/5" |
| B4 | 서비스만 같으면 어느 기관 관광지에서나 도장 가능. 통계와 T-A-06 도장 수는 우리 기관 관광지 도장만 |
| B5 | 분실 이전 대상 = stock + 기록 없는 키링. visits·completions·photos·notes·point_ledger·token_badges 이전, token_views 유지. 옛 키링 lost + replaced_by_token_id, 새 키링 issued, 한 트랜잭션 |
| B6/D6 | 재태그: 분모 = 같은 웹 전체 마지막 도장 후 7일 지난 키링, 분자 = 그 시점 이후 token_views(nfc/manual) 1건 이상. nfc·manual 따로도 표시. 대상 = 기간 내 우리 기관 관광지 첫 도장 키링 |
| B7 | localStorage 키링 목록(최대 5, 최근 순). /k/ 진입 시 맨 앞으로, 내 기록에 키링 바꾸기, 해제는 하나씩 |
| B8 | 완료 화면 구절 = 노출 구절 중 무작위, 구절 수정은 최고 관리자만 |
| B9 | 순례 하단 메뉴: 홈·성지·순례 수첩·내 기록 |
| C1 | 키링 코드 문자 31자, 8자리 |
| C2/D4 | 틀린 코드 10회 5분 / 20회 10분 / 30회 30분 / 50회 이상 24시간 + 최고 관리자 해제. 24시간 무오류 시 초기화, 맞는 코드로 초기화 안 함, 코드 조회만 차단 |
| C3 | 리더 3초 무응답 → 오프라인 저장. 기기 시각 사용, 서버보다 5분 이상 미래면 서버 시각 |
| C4 | 미확인 완주는 순서대로, ④ 보너스 카드는 그 완주분만 |
| C5 | 사진 비공개 저장소 + 시간 제한 링크 |
| C6 | 최고 관리자 1개(SUPER_ADMIN_EMAIL), 1단계 스크립트로 생성 |
| C7/C8 | 기획서 문구 그대로, 자리 표시 이미지 / Asia/Seoul |
| D1 | 키링을 대서 열린 화면에서 사진 여러 장 한 번에 업로드 + 하단 진행 오버레이 + 실패 시 재시도. 붙일 지점 기본값 = 가장 최근 도장 지점 [추정]. 한 방문 3장 제한은 기획서 13장·시험 8번 규칙이며 settings.photo_limit_per_visit 로 변경 가능 |
| D3 | PWA(설치) 사용 안 함. 리더 화면에만 오프라인 캐시(public/reader-sw.js) + 오프라인 대기열(IndexedDB, 최대 500건) |
| E1–E9 | 기본값대로. E10(PWA 이름·아이콘)은 PWA 미사용으로 해당 없음 |
| JS | TypeScript 사용 안 함. 순수 JavaScript(.js/.jsx) + React(Next.js) |
| R-01~03 | R-01 태그 대기(지점·관광지 이름, NFC 위치 화살표, 온라인/오프라인·대기 전송 수, 화면 꺼짐 방지) / R-02 결과 2초(완주 3초) / R-03 설정(PIN → 등록·상태·지금 보내기·등록 해제) |
| 문구 | 순례 리더 결과는 '인장·순례' 표현 사용 [추정] |
| DB | 기획서 11장 규칙대로 모든 테이블에 id·created_at·updated_at. 도장 판정은 DB 함수 record_stamp 한 트랜잭션 |
| 캐시 | 서버 지역 = 도쿄(hnd1, DB와 같은 곳). 사용자 화면 데이터는 폰 메모리에 키링별로 기억해 먼저 보여 주고 뒤에서 갱신, 저장·삭제 성공 시 모두 비움. 서버(CDN) 캐시는 모두에게 같은 성경 구절 API만(5분), 키링별 데이터는 서버 캐시 금지 |
| 디자인 | 포인트 디자인 시스템(mightycha0826-design.md)으로 교체. tour = 조합 6 청록·주황(따뜻한 회색), pilgrim = 조합 7 남색·라임(차가운 회색). 글꼴 Wanted Sans, 아이콘 Material Symbols Rounded, 다크 모드는 시스템 설정을 따름. 기획서 문구는 그대로 두고 모양만 바꿈. 탭 이름 12px·보조 글자 15px로 디자인 문서(11px·13px)보다 조금 키움(어르신 가독성) |
| 보안: 칩 UID | DB 에는 UID 원문 대신 HMAC-SHA256(CHIP_UID_KEY) 만 저장(chip_uid_hash). 원문은 로그에도 안 남김. 기존 원문은 `npm run uid:hash` 로 변환 |
| 보안: UID 단독 | UID 는 복제가 쉬워서 UID 만으로는 도장 불가(설정 allow_uid_only_stamp 기본 false). 일반 칩은 처음 본 UID 에 키링을 묶고, 이후 다른 UID + 같은 URL 은 TAG_MISMATCH |
| 보안: 424 칩 | NTAG 424 DNA SUN 지원. 서버가 picc/cmac(AES-CMAC) 검증, 읽기 카운터는 반드시 증가(아니면 REPLAYED). 한 번 SUN 으로 찍힌 키링은 이후 고정 URL/UID 로 못 찍음(SUN_REQUIRED). 사용자 폰 탭(/k)도 카운터를 소모 |
| 보안: 리더 요청 | client_event_id 로 멱등 처리(같은 요청 재전송 시 저장된 결과 반환), 7일 넘은 태그 시각은 TOO_OLD, 리더당 1분 120건 제한. 가상 리더(sim)는 이 제한 밖 |
| 보안: DB 권한 | 브라우저는 Supabase 를 로그인에만 쓰므로 anon/authenticated 의 테이블·함수 권한을 전부 회수(0007) |
| 보안: 웹 | 다른 출처의 API 쓰기 요청 403(CSRF), 보안 헤더(HSTS, X-Frame-Options, Referrer-Policy 등), /api/health 는 ENABLE_DEV_TOOLS 일 때만 |
