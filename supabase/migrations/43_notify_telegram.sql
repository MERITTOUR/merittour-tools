-- ════════════════════════════════════════════════════════════════
-- 43_notify_telegram.sql — 새 계정 승인 대기 → 마스터 휴대폰(텔레그램) 알림  (멱등)
--
--  알리는 때: app_users 에 새 줄이 승인 전(active=false)으로 남을 때 = 로그인 화면에서 직접 가입한 계정
--   (2026-12-22 부터 「가입하기」 = 이름 · 이메일 · 비밀번호로 바로 가입 → 마스터가 권한 관리에서 승인 · 담당 화면 지정).
--   역할을 정해 초대한 계정은 17 의 트리거가 바로 승인하므로 알리지 않는다.
--  보내는 내용: 위 한 줄 + 적은 이름뿐(이메일 · 부서 · 메모 없음). 이름의 주소 · 기호는 지운다.
--  토큰은 여기 · 저장소 · 채팅에 두지 않는다 — Supabase Vault 의 비밀값 이름 telegram_bot_token.
--   없으면 조용히 아무것도 보내지 않는다.
--  한 시간에 10건까지만(가입은 로그인 전에 누구나 할 수 있다 — 몰려도 폭주하지 않게).
--  알림이 어떤 이유로 실패해도 가입(계정 생성)은 막지 않는다.
--  되돌리기: 맨 아래.
-- ════════════════════════════════════════════════════════════════
create extension if not exists pg_net;

create table if not exists public.notify_targets (
  id bigint generated always as identity primary key,
  chat_id text not null unique,
  name text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.notify_log (
  id bigint generated always as identity primary key,
  kind text not null,
  request_id bigint,
  at timestamptz not null default now()
);
create index if not exists notify_log_at on public.notify_log(at desc);

-- 받는 사람 · 보낸 기록은 마스터(owner)만 읽는다. 쓰기는 서버(트리거 · SQL 편집기)에서만.
alter table public.notify_targets enable row level security;
alter table public.notify_log enable row level security;
revoke all on public.notify_targets, public.notify_log from anon, authenticated;
grant select on public.notify_targets, public.notify_log to authenticated;
drop policy if exists notify_targets_sel on public.notify_targets;
create policy notify_targets_sel on public.notify_targets for select to authenticated using ((select public.mt_is_owner()));
drop policy if exists notify_log_sel on public.notify_log;
create policy notify_log_sel on public.notify_log for select to authenticated using ((select public.mt_is_owner()));

-- 보내기 — 안에서만 부른다(로그인 계정도 직접 못 부른다). 돌려주는 값 = 보낸 건수.
create or replace function public.mt_notify_telegram(p_kind text, p_text text, p_url text default null, p_btn text default null) returns integer
language plpgsql security definer set search_path = public as $fn$
declare v_token text; r record; n int := 0; v_req bigint; v_body jsonb;
begin
  select btrim(decrypted_secret) into v_token from vault.decrypted_secrets where name = 'telegram_bot_token' limit 1;
  if coalesce(v_token, '') !~ '^[0-9]+:[A-Za-z0-9_-]{20,}$' then return 0; end if;
  for r in select chat_id from notify_targets where active loop
    v_body := jsonb_build_object('chat_id', r.chat_id, 'text', left(p_text, 1000), 'link_preview_options', jsonb_build_object('is_disabled', true));
    if p_url is not null then v_body := v_body || jsonb_build_object('reply_markup', jsonb_build_object('inline_keyboard', jsonb_build_array(jsonb_build_array(jsonb_build_object('text', coalesce(p_btn, '열기'), 'url', p_url))))); end if;
    v_req := net.http_post(url := 'https://api.telegram.org/bot' || v_token || '/sendMessage', body := v_body, timeout_milliseconds := 8000);
    insert into notify_log(kind, request_id) values (p_kind, v_req);
    n := n + 1;
  end loop;
  return n;
exception when others then
  raise warning 'mt_notify_telegram: 보내지 못함(%)', sqlstate;   -- 오류 글에 주소(토큰)가 섞일 수 있어 코드만 남긴다
  return 0;
end $fn$;
revoke all on function public.mt_notify_telegram(text, text, text, text) from public, anon, authenticated;

-- 새 계정이 승인 전(active=false)으로 남았을 때 알린다
create or replace function public.mt_notify_signup() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare v_name text; v_n int;
begin
  -- 17 의 트리거(trg_app_users_apply_request)가 먼저 돌아 승인했으면 알릴 것이 없다 — 지금 줄을 다시 읽는다
  if (select active from app_users where id = new.id) is not false then return new; end if;
  select count(*) into v_n from notify_log where at > now() - interval '1 hour';
  if v_n >= 10 then return new; end if;
  v_name := left(btrim(regexp_replace(coalesce(new.name, ''), '[[:cntrl:]./:@<>\\]', ' ', 'g')), 30);
  perform mt_notify_telegram('pending_account',
    '새 계정 승인 대기' || case when v_name <> '' then E'\n이름: ' || v_name else '' end || E'\n권한 관리에서 승인 · 담당 화면을 지정해 주세요.',
    'https://merittour.github.io/merittour-tools/admin/users/', '권한 관리 열기');
  return new;
exception when others then
  return new;   -- 알림 때문에 가입이 막히면 안 된다
end $fn$;
revoke all on function public.mt_notify_signup() from public, anon, authenticated;

-- 이름이 trg_app_users_apply_request 보다 뒤(알파벳 순으로 실행)여야 한다
drop trigger if exists trg_app_users_notify_pending on public.app_users;
create trigger trg_app_users_notify_pending after insert on public.app_users
  for each row execute function public.mt_notify_signup();

-- 되돌리기:
--   drop trigger if exists trg_app_users_notify_pending on public.app_users;
--   drop function if exists public.mt_notify_signup();
--   drop function if exists public.mt_notify_telegram(text, text, text, text);
--   drop table if exists public.notify_log, public.notify_targets;
--   drop extension if exists pg_net;
