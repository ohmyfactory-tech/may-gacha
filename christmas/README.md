# 🍡 메이마을 크리스마스 대작전 v8

박지훈 팬 메이를 위한 **3D 클레이 디오라마 크리스마스 마을** 웹게임 (모바일 풀스크린).

- **인트로**: 눈 내리는 밤하늘 · 나무 팻말 · 산타 지훈 실사 폴라로이드 + 두 멘트 말풍선(`메이야 우리 마을에 놀러올래?` ↔ `MAY 크리스마스!`)
  · 상단 제목 `12월에만 열리는 비밀 메이마을 선착순 529채 분양중`
- **마을 지도**: 거대한 클레이 트리(장식 529칸) + 529채의 집(선착순). 핀치 줌 · 드래그 이동 · ＋/− 버튼
- **입주신청서**: 박지훈 작품 3개 맞히기 → 닉네임/스레드 아이디(선택)/지붕·문 색 → `No. 001`~`No. 529`
- **트리 장식**: 내 사진 1장(256×256 자동 압축) + 한 마디 → 1회. 장식을 누르면 카드(좋아요·놀러가기·스레드)
- **내 방(아늑한 통나무 오두막 · v8.1)**: 기존 클레이 오두막 배경 그대로 · 양말 속 운세, 벽시계 5:29 이스터에그, 3D 클레이 오너먼트 6종 트리 꾸미기, 집주인 사진 팝업북(표지 스티커 + 입체 컷아웃), 지훈 TV
  · **정면 3×3 '지훈존' 책장**: 오른쪽 대형 진열대 자리만 화이트+오크 정면 책장(`assets/shelf_modern.svg`)으로 교체 → 산 굿즈(보이스 키링·응원봉·잡지·연성 아이템)를 진열하고 눌러서 조작
  · 가구 배치 편집(슬롯 스왑 · 벽난로 앞 바닥 포함) · 캐시버스팅 `?v=15`
- **🛍️ 쇼핑타운**: 보이스 키링 가게 · 응원봉 가게(메이 3색 · 켜기/끄기/깜빡이/3색/흔들기) · 잡지 가게 · 🪄 지훈 마법사집 · 🧺 메이 플리마켓
  · 마법사집: 사진 → 배경 자동 제거(투명/둥근 스티커/폴라로이드) → 128×128 WebP(~4KB) 연성, 연성 중 `assets/magic_jihoon.mp4`(무음) 재생 + `js/sfx.js` 마법 효과음
  · 플리마켓: 가격 30/50/100 눈송이 등록 → 판매되면 `village_sales` 기록 → 제작자 접속 시 자동 정산(+눈송이), 관리자(0529) 숨김/삭제
  · Supabase 테이블 `village_market_items` · `village_sales` (SQL: `deliverables/may-christmas-v8/flea-market.sql`, 실행 전엔 로컬 폴백)
- **17:29 지훈시**: 하늘을 지나가는 소시미 썰매를 잡으면 황금 소시미 장식(1회)
- **추억 카드**: 900×1200 PNG 저장 · Web Share · 스레드 공유
- **신년 잠금**: 2027-01-01 00:00 KST 자동 잠금 (관리자 열쇠로 해제)
- **저장소(2026-12-16 실시간 공유 DB 연결)**: 개인 상태(내 집·출석·좋아요·어드벤트)는 이 기기 `localStorage`, 공유 상태(집·트리 장식·방명록)는 Supabase `village_houses`·`village_ornaments`·`village_guestbooks`.
  · 입주는 `POST`로 자리 선점 → 같은 번호 선점 시 `409` 를 받아 "다른 메이가 먼저 입주한 집" 토스트로 막고 명단을 다시 받습니다.
  · 꾸미기(벽 포스터·가구·소심이 옷·TV 색·트리)는 `village_houses.cabin_state`(jsonb)로 `PATCH`, 장식은 `POST`, 방명록은 `POST`.
  · 20초 폴링으로 다른 메이의 집·장식·방명록을 반영합니다(탭이 숨겨지면 쉼).
  · 테이블이 없거나 권한/네트워크가 막히면 조용히 localStorage로 폴백(에러 없음). `?cloud=off` 로 강제 로컬 모드.
  · 설정은 `js/data.js` 의 `SUPABASE_URL`·`SUPABASE_KEY`(공개 publishable 키만, service_role 금지).

## 구조

```
index.html
css/style.css
js/
  data.js   설정·시드 데이터(가상 닉네임만)
  util.js   공용 유틸·사운드·눈·이미지 압축
  store.js  StorageAdapter + 상태
  ui.js     모달
  pz.js     팬/핀치 줌 스테이지
  intro.js  인트로
  flow.js   입주·장식·카드·금고·시계·팝업북 등 플로우
  village.js 마을 지도(529채 + 트리)
  cabin.js  오두막 씬
  admin.js  관리자(🔑 · SHA-256)
  share.js  900×1200 추억 카드
  town.js   🛍️ 쇼핑타운 (상점 · 진열대 조작 · 마법사집)
  market.js 🧺 메이 플리마켓 (등록 · 구매 · 판매 정산 · 관리자 숨김)
  app.js    부팅·화면 전환·17:29 타이머·잠금
css/town.css 쇼핑타운·플리마켓·마법 솥 스타일
assets/
  santa_cut.webp / sosimi_cut.webp / tree_cut.webp   (배경 제거)
  village_bg.webp                                    (마을 배경)
  shelf_modern.svg                                   (정면 3×3 화이트+오크 진열 책장)
  orn_bauble.webp / orn_bunny.webp / orn_snowman.webp / orn_ginger.webp / orn_star.webp / orn_gift.webp
                                                     (3D 클레이 트리 오너먼트 6종)
  keyring_purple.webp / keyring_pink.webp            (보이스 키링 실사 크롭)
  magic_jihoon.mp4 / magic_jihoon_poster.webp        (연성 중 지훈 마법 클립 · 무음 288KB)
```

## 관리자

- 마을 화면 오른쪽 아래 아주 흐린 🔑 버튼 → 비밀번호 입력
- 기본 비밀번호: **0529** (`js/admin.js` 의 `ADMIN_HASH` = SHA-256("0529"))
- 비밀번호 변경: `printf '새비밀번호' | shasum -a 256` 결과를 `ADMIN_HASH` 에 넣기
- 기능: 장식 삭제, 집 삭제, 신년 잠금 미리보기, 🧺 플리마켓 아이템 숨김/삭제

## 규칙

- 실제 SNS 아이디·실명·사업자명을 넣지 않습니다. 시드 주민은 모두 가상 닉네임입니다.
- 배포: GitHub Pages `ohmyfactory-tech/may-gacha` → `christmas/`

빌드 도구·의존성 없음 (정적 파일).
