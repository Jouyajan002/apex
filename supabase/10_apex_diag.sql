-- APEX 2.1.28 — گزارشِ تشخیصیِ برنامه (فقط رویدادهای فنی؛ بدونِ اطلاعاتِ کسب‌وکار).
-- برنامه فقط می‌نویسد (apex_diag_submit)؛ خواندن فقط برای مدیر (SQL). گزارش‌های بیش از ۳۰ روز خودکار پاک می‌شوند.
create table if not exists public.apex_diag (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device text not null,
  module text,
  info jsonb,
  events jsonb
);
create index if not exists apex_diag_device_idx on public.apex_diag (device, created_at desc);
alter table public.apex_diag enable row level security;
revoke all on public.apex_diag from anon, authenticated;

create or replace function public.apex_diag_submit(p_device text, p_module text, p_info jsonb, p_events jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_device is null or p_device !~ '^D[A-Z0-9]{4,12}$' then return jsonb_build_object('ok', false, 'error', 'bad_device'); end if;
  if jsonb_typeof(p_events) <> 'array' then return jsonb_build_object('ok', false, 'error', 'bad_events'); end if;
  if pg_column_size(p_events) > 60000 or pg_column_size(p_info) > 4000 then return jsonb_build_object('ok', false, 'error', 'too_big'); end if;
  select count(*) into n from public.apex_diag where device = p_device and created_at > now() - interval '1 day';
  if n >= 60 then return jsonb_build_object('ok', false, 'error', 'rate', 'code', p_device); end if;
  insert into public.apex_diag (device, module, info, events) values (p_device, left(p_module, 20), p_info, p_events);
  return jsonb_build_object('ok', true, 'code', p_device);
end $$;
revoke all on function public.apex_diag_submit(text, text, jsonb, jsonb) from public;
grant execute on function public.apex_diag_submit(text, text, jsonb, jsonb) to anon, authenticated;

create or replace function public._apex_diag_trim() returns trigger language plpgsql security definer set search_path = public as $$
begin delete from public.apex_diag where created_at < now() - interval '30 days'; return null; end $$;
drop trigger if exists apex_diag_trim on public.apex_diag;
create trigger apex_diag_trim after insert on public.apex_diag for each statement execute function public._apex_diag_trim();
