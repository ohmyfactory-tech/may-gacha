/* =========================================================
 * 벤티 보이스 키링 50명 제보 트래커 — 설정 파일
 * ---------------------------------------------------------
 * 아래 두 값을 채우면 "실시간 공유 모드"(Supabase DB)로,
 * 비워 두면 "미리보기 모드"(이 기기의 localStorage)로 동작합니다.
 *
 * 1) supabase.com 에서 무료 프로젝트 1개 생성
 * 2) SQL Editor 에 venti/supabase.sql 전체 붙여넣고 실행
 * 3) Project Settings → API 에서 Project URL / publishable(anon) 키 복사
 * 4) 아래에 붙여넣고 이 파일을 커밋 → 모두가 같은 목록을 봅니다.
 *
 * ※ service_role(secret) 키는 절대 넣지 마세요. 여기 들어가는 건
 *   공개 클라이언트용 publishable(anon) 키 하나뿐입니다.
 * ========================================================= */
window.VENTI_CONFIG = {
  SUPABASE_URL: 'https://tvjzmnsblueolevfzwld.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_GIMJjy7efPLKyAqvBeaFjA_lDGTMB9f'
};
