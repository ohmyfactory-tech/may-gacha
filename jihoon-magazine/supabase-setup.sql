-- ============================================================
-- 박지훈 잡지리스트 공유 버전 — Supabase 설정 SQL
-- Supabase 대시보드 > SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요.
-- 비밀번호는 평문으로 저장하지 않습니다. 브라우저에서 해시(SHA-256)로
-- 바꾼 값만 서버로 보내고, 그 해시만 저장합니다.
-- ============================================================

create extension if not exists pgcrypto;

-- 1) 사용자 (닉네임 + 비밀번호 해시)
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  nickname text unique not null,
  pin_hash text not null,
  created_at timestamptz default now()
);

-- 2) 보유/분철 체크 (사용자별)
create table if not exists public.user_checks (
  user_id uuid references public.app_users(id) on delete cascade,
  magazine_slug text not null,
  owned boolean default false,
  cut boolean default false,
  updated_at timestamptz default now(),
  primary key (user_id, magazine_slug)
);

-- 3) 공유 표지 사진 (다 같이 넣고 다 같이 봄)
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  magazine_slug text not null,
  photo_url text not null,
  storage_path text,
  uploader_nickname text,
  created_at timestamptz default now()
);
create index if not exists photos_slug_idx on public.photos(magazine_slug, created_at desc);

-- RLS 켜기 (직접 테이블 접근은 막고, 아래 함수/정책으로만 접근)
alter table public.app_users enable row level security;
alter table public.user_checks enable row level security;
alter table public.photos enable row level security;

-- 사진은 누구나 볼 수 있고, 누구나 올릴 수 있음 (공유 목적)
drop policy if exists "photos_select" on public.photos;
create policy "photos_select" on public.photos for select using (true);
drop policy if exists "photos_insert" on public.photos;
create policy "photos_insert" on public.photos for insert with check (true);
-- 사진 삭제는 아래 RPC(delete_photo)로만 (본인 닉네임+비밀번호 확인)

-- app_users / user_checks 는 직접 접근 정책 없음 = anon 직접 조회 불가.
-- 아래 security definer 함수로만 접근합니다.

-- 로그인 또는 가입: 닉네임이 없으면 만들고, 있으면 비밀번호 해시 확인
create or replace function public.app_login(p_nickname text, p_pin_hash text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_hash text;
begin
  if length(trim(p_nickname)) < 1 or length(p_pin_hash) < 32 then
    raise exception 'invalid_input';
  end if;
  select id, pin_hash into v_id, v_hash from app_users where nickname = trim(p_nickname);
  if v_id is null then
    insert into app_users(nickname, pin_hash) values (trim(p_nickname), p_pin_hash)
    returning id into v_id;
    return v_id;
  end if;
  if v_hash <> p_pin_hash then
    raise exception 'wrong_password';
  end if;
  return v_id;
end $$;

-- 내 체크 목록 가져오기 (비밀번호 확인 후)
create or replace function public.app_get_checks(p_nickname text, p_pin_hash text)
returns table(magazine_slug text, owned boolean, cut boolean)
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from app_users where nickname = trim(p_nickname) and pin_hash = p_pin_hash;
  if v_id is null then raise exception 'wrong_password'; end if;
  return query select c.magazine_slug, c.owned, c.cut from user_checks c where c.user_id = v_id;
end $$;

-- 체크 저장 (비밀번호 확인 후)
create or replace function public.app_set_check(
  p_nickname text, p_pin_hash text, p_slug text, p_owned boolean, p_cut boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from app_users where nickname = trim(p_nickname) and pin_hash = p_pin_hash;
  if v_id is null then raise exception 'wrong_password'; end if;
  insert into user_checks(user_id, magazine_slug, owned, cut, updated_at)
  values (v_id, p_slug, p_owned, p_cut, now())
  on conflict (user_id, magazine_slug)
  do update set owned = excluded.owned, cut = excluded.cut, updated_at = now();
end $$;

-- 사진 삭제 (올린 본인만: 닉네임+비밀번호 확인)
create or replace function public.app_delete_photo(
  p_nickname text, p_pin_hash text, p_photo_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare v_ok boolean;
begin
  select exists(select 1 from app_users where nickname = trim(p_nickname) and pin_hash = p_pin_hash)
    into v_ok;
  if not v_ok then raise exception 'wrong_password'; end if;
  delete from photos where id = p_photo_id and uploader_nickname = trim(p_nickname);
end $$;

grant execute on function public.app_login(text,text) to anon;
grant execute on function public.app_get_checks(text,text) to anon;
grant execute on function public.app_set_check(text,text,text,boolean,boolean) to anon;
grant execute on function public.app_delete_photo(text,text,uuid) to anon;

-- ============================================================
-- Storage 버킷: magazine-photos (공개 읽기, 누구나 업로드)
-- 버킷이 없으면 아래 SQL이 만들어 줍니다.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('magazine-photos', 'magazine-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "magazine_photos_read" on storage.objects;
create policy "magazine_photos_read" on storage.objects
  for select using (bucket_id = 'magazine-photos');

drop policy if exists "magazine_photos_insert" on storage.objects;
create policy "magazine_photos_insert" on storage.objects
  for insert with check (bucket_id = 'magazine-photos');

-- 주의: storage.objects 삭제 정책은 만들지 않습니다.
-- 사진 제거는 photos 테이블 행 삭제(RPC)로 처리하고, 파일은 버킷에 남을 수 있습니다.
-- 완전히 지우려면 Supabase 대시보드 > Storage에서 직접 삭제하세요.
