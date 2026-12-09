-- ════════════════════════════════════════════════════════════════
-- 42_staff_stats.sql — 담당 상품 통계: 숙소 담당자 지정 + 담당자 메모 (신규 · 멱등 · 비파괴)
-- 2026-12-09 · Min 「각 담당자들이 본인의 담당 지역, 상품들의 연간 통계나 여러가지 담당자들이 알면 좋은 것들을
--   데이터등록을 통해 알아볼 수 있는 기능」 → 숙소 단위 담당 · 전부 보되 내 담당 먼저 · 담당자 메모.
-- 선행: 04(mt_has_role · mt_is_admin) · 08(mt_actor_name)
--
--   mt_resort_assign(resort_key, user_id)  — 숙소(리조트 마스터 key)마다 담당자. 한 숙소에 여러 명 · 한 사람이 여러 숙소.
--   mt_resort_note(id, resort_key, body …) — 숙소별 담당자 메모(현지 이슈 · 계약 조건 · 민원 · 특이사항). 다음 담당자도 본다.
--
-- 통계 숫자 자체는 저장하지 않는다 — 대시보드가 등록된 엠클릭 자료(data_registry)를 analyze() 로 읽어 그때그때 센다.
-- 숫자를 따로 저장하면 자료를 다시 올렸을 때 두 숫자가 갈라진다.
-- 회원 개인정보(이름 · 연락처)는 여기 적지 않는다 — 메모는 숙소 운영 이야기만.
-- ════════════════════════════════════════════════════════════════

-- ── 1) 담당자 지정 ───────────────────────────────────────────────
create table if not exists public.mt_resort_assign (
  resort_key  text        not null,
  user_id     uuid        not null references auth.users(id) on delete cascade,
  user_name   text,                                   -- 표시명(트리거가 app_users 에서 채운다)
  assigned_by text,                                   -- 지정한 사람(트리거)
  created_at  timestamptz not null default now(),
  primary key (resort_key, user_id),
  constraint mt_resort_assign_key_shape check (resort_key ~ '^[a-z0-9_]{1,40}$')
);

comment on table public.mt_resort_assign is
  '숙소(리조트 마스터 key)별 담당자. 대시보드 「담당 상품 통계」가 내 담당을 먼저 보여 줄 때 쓴다(2026-12-09).';

create index if not exists mt_resort_assign_user_idx on public.mt_resort_assign (user_id);

create or replace function public.mt_ra_stamp()
  returns trigger language plpgsql security definer set search_path = public as $$
  begin
    -- 지정된 사람의 표시명은 서버가 채운다 — 일반 직원은 다른 사람의 app_users 행을 읽지 못한다.
    select coalesce(nullif(u.name, ''), u.email) into new.user_name
      from public.app_users u where u.id = new.user_id;
    new.assigned_by := public.mt_actor_name();
    new.created_at  := now();
    return new;
  end;
$$;

drop trigger if exists trg_ra_stamp on public.mt_resort_assign;
create trigger trg_ra_stamp before insert on public.mt_resort_assign
  for each row execute function public.mt_ra_stamp();

alter table public.mt_resort_assign enable row level security;

drop policy if exists ra_select on public.mt_resort_assign;
drop policy if exists ra_insert on public.mt_resort_assign;
drop policy if exists ra_delete on public.mt_resort_assign;

-- 조회: 운영진 전원(누가 어디 담당인지는 다 같이 본다)
create policy ra_select on public.mt_resort_assign
  for select to authenticated
  using (public.mt_has_role(array['admin','sales','air','manage']));

-- 지정: 본인은 스스로 · 다른 사람은 owner·admin 만
create policy ra_insert on public.mt_resort_assign
  for insert to authenticated
  with check (public.mt_has_role(array['admin','sales','air','manage'])
              and (user_id = (select auth.uid()) or public.mt_is_admin()));

create policy ra_delete on public.mt_resort_assign
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.mt_is_admin());

-- 수정 정책은 두지 않는다 — 지정은 넣고 빼기만 한다.

-- ── 2) 담당자 메모 ───────────────────────────────────────────────
create table if not exists public.mt_resort_note (
  id          bigint      generated always as identity primary key,
  resort_key  text        not null,
  body        text        not null,
  pinned      boolean     not null default false,     -- 위에 고정(계약 조건처럼 늘 봐야 하는 것)
  author_id   uuid        references auth.users(id) on delete set null,
  author_name text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint mt_resort_note_key_shape check (resort_key ~ '^[a-z0-9_]{1,40}$'),
  constraint mt_resort_note_body_len  check (char_length(btrim(body)) between 1 and 4000)
);

comment on table public.mt_resort_note is
  '숙소별 담당자 메모(현지 이슈 · 계약 조건 · 민원 · 특이사항). 회원 실명·연락처는 적지 않는다(2026-12-09).';

create index if not exists mt_resort_note_key_idx on public.mt_resort_note (resort_key, created_at desc);

create or replace function public.mt_rn_stamp()
  returns trigger language plpgsql security definer set search_path = public as $$
  begin
    if tg_op = 'INSERT' then
      new.author_id   := auth.uid();
      new.author_name := public.mt_actor_name();
      new.created_at  := now();
    else
      new.author_id   := old.author_id;                 -- 쓴 사람 · 쓴 때는 고쳐도 그대로
      new.author_name := old.author_name;
      new.created_at  := old.created_at;
      new.resort_key  := old.resort_key;
    end if;
    new.updated_at := now();
    return new;
  end;
$$;

drop trigger if exists trg_rn_stamp on public.mt_resort_note;
create trigger trg_rn_stamp before insert or update on public.mt_resort_note
  for each row execute function public.mt_rn_stamp();

alter table public.mt_resort_note enable row level security;

drop policy if exists rn_select on public.mt_resort_note;
drop policy if exists rn_insert on public.mt_resort_note;
drop policy if exists rn_update on public.mt_resort_note;
drop policy if exists rn_delete on public.mt_resort_note;

create policy rn_select on public.mt_resort_note
  for select to authenticated
  using (public.mt_has_role(array['admin','sales','air','manage']));

create policy rn_insert on public.mt_resort_note
  for insert to authenticated
  with check (public.mt_has_role(array['admin','sales','air','manage']));

-- 고치기 · 지우기: 쓴 사람 본인 또는 owner·admin
create policy rn_update on public.mt_resort_note
  for update to authenticated
  using      (author_id = (select auth.uid()) or public.mt_is_admin())
  with check (author_id = (select auth.uid()) or public.mt_is_admin());

create policy rn_delete on public.mt_resort_note
  for delete to authenticated
  using (author_id = (select auth.uid()) or public.mt_is_admin());

-- ── 3) 권한 ──────────────────────────────────────────────────────
revoke all on public.mt_resort_assign from anon;
revoke all on public.mt_resort_note   from anon;
grant select, insert, delete         on public.mt_resort_assign to authenticated;
grant select, insert, update, delete on public.mt_resort_note   to authenticated;

-- 트리거 함수는 직접 부를 일이 없다(24 와 같은 방식으로 잠근다)
revoke execute on function public.mt_ra_stamp(), public.mt_rn_stamp() from public, anon, authenticated;
