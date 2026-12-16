-- =========================================================
-- 벤티 보이스 키링 50명 제보 트래커 · Supabase 테이블
-- Supabase → SQL Editor 에 전체 붙여넣고 [Run]
-- =========================================================

create table if not exists public.venti_winners (
  id           uuid primary key default gen_random_uuid(),
  platform     text not null check (platform in ('threads', 'x')),
  handle       text not null,                       -- 표시용 아이디(입력값)
  handle_norm  text not null unique,                -- 소문자 정규화 아이디(중복 기준)
  post_url     text not null,                       -- 정규화된 게시물 링크
  post_url_norm text not null unique,               -- 중복 판정용 링크(쿼리 제거)
  memo         text,
  created_at   timestamptz not null default now()
);

create index if not exists venti_winners_created_idx
  on public.venti_winners (created_at asc);

alter table public.venti_winners enable row level security;

-- 누구나 읽기 (팬들이 현황을 봄)
drop policy if exists venti_read on public.venti_winners;
create policy venti_read on public.venti_winners
  for select to anon using (true);

-- 누구나 제보(추가) — 중복은 unique 제약이 막아 줍니다
drop policy if exists venti_insert on public.venti_winners;
create policy venti_insert on public.venti_winners
  for insert to anon with check (true);

-- 관리자 삭제용. 앱의 비밀번호(관리자 모드)는 화면 잠금일 뿐이라
-- anon 키로도 삭제가 됩니다. 더 엄격히 하려면 이 정책을 지우고
-- 삭제는 service_role 키로만 하세요.
drop policy if exists venti_delete on public.venti_winners;
create policy venti_delete on public.venti_winners
  for delete to anon using (true);
