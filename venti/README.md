# 🎤 벤티 보이스 키링 50명 제보 트래커

벤티(Venti) 박지훈 보이스 키링 이벤트 당첨자 **50명**이 실제로 다 차는지 팬들이 함께 제보·확인하는 공개 도장판입니다.

- 라이브: <https://ohmyfactory-tech.github.io/may-gacha/venti/>
- 구성: `index.html` (화면·로직 전체) + `config.js` (DB 설정) + `supabase.sql` (DB 스키마)
- **현재 상태(2026-12-16): 실시간 공유 모드 연결 완료** — Supabase 프로젝트 `tvjzmnsblueolevfzwld`, 공개 publishable 키만 사용

## 지금 동작 모드

| config.js 상태 | 모드 | 설명 |
| --- | --- | --- |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` 비어 있음 | **미리보기 모드** | 내 기기(localStorage)에만 저장. 화면 확인·시연용 |
| 두 값 채움 | **실시간 공유 모드** | Supabase DB에 저장 → 링크를 연 모든 팬이 같은 목록·도장판을 봄 |

상단 오른쪽 뱃지에 현재 모드가 표시됩니다.

## 실시간 공유 모드로 전환하기 (5분)

1. <https://supabase.com> 무료 프로젝트 생성
2. **SQL Editor** 에 `supabase.sql` 전체를 붙여넣고 Run
3. **Project Settings → API** 의 `Project URL`, `anon public` 키 복사
4. `config.js` 의 두 값에 붙여넣고 저장 → 커밋·푸시 (GitHub Pages 자동 반영)

## 중복 필터

- **아이디**: `@` 제거 + 소문자 정규화 후 비교 → 이미 있으면 `이미 등록된 아이디 입니다.` (플랫폼이 달라도 같은 아이디면 차단)
- **게시물 링크**: `threads.net/threads.com/x.com/twitter.com` 만 허용, `?igsh=...` 등 쿼리·해시 제거 후 비교 → 이미 있으면 `이미 등록된 게시물 링크예요!`
- DB 모드에서도 `handle_norm`, `post_url_norm` **unique 제약**이 2차로 막아 줍니다.

## 관리자 모드

하단 `🔐 관리자` → 비밀번호 입력(SHA-256 비교) → 각 항목에 `삭제` 버튼이 나타납니다. 허위·오제보 정리용.
비밀번호를 잊었을 때는 `index.html` 의 `ADMIN_HASH` 값을 새 비밀번호의 SHA-256으로 바꾸면 됩니다.

```bash
printf '새비밀번호' | sha256sum
```

## 관리자 삭제 보안 메모

`supabase.sql` 의 `venti_delete` 정책은 anon 키로 삭제를 허용합니다(화면의 비밀번호는 잠금장치일 뿐).
외부에서 마음대로 지워질 걱정이 되면 이 정책을 지우고, 삭제가 필요할 때만 Supabase 대시보드에서 직접 지우세요.
