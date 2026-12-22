-- APEX 2.1.25 — «اپیکس هاسپیتل» (مدیریتِ شفاخانه و کلینیک)
-- افزایشی و قابلِ اجرای دوباره. هیچ ردیف، جدول یا ستونِ موجودی تغییر نمی‌کند.

-- ═════════ ۱) برنامهٔ تازه ═════════
insert into public.apex_modules (id, name_fa, default_ws_name, active, sort)
values ('hospital', 'اپیکس هاسپیتل', 'شفاخانهٔ من', true, 4)
on conflict (id) do nothing;

-- ═════════ ۲) دادهٔ هاسپیتل (یک جدولِ همگام برای همهٔ بخش‌ها؛ همان الگوی ایجوکیشن) ═════════
create table if not exists public.hos_records (
    id           uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references public.workspaces(id) on delete cascade,
    collection   text not null,
    record_id    text not null,
    data         jsonb,
    revision     bigint not null default 1,
    updated_at   timestamptz not null default now(),
    created_at   timestamptz not null default now(),
    deleted_at   timestamptz,
    device_key   text,
    user_id      uuid default auth.uid(),
    unique (workspace_id, collection, record_id)
);
create index if not exists hos_records_ws_updated_idx on public.hos_records (workspace_id, updated_at);

create or replace function public._hos_touch() returns trigger language plpgsql as $$
begin
    new.updated_at := clock_timestamp();
    if tg_op = 'UPDATE' then new.revision := coalesce(old.revision, 0) + 1; new.created_at := old.created_at; new.workspace_id := old.workspace_id; end if;
    return new;
end $$;
drop trigger if exists hos_records_touch on public.hos_records;
create trigger hos_records_touch before insert or update on public.hos_records for each row execute function public._hos_touch();

alter table public.hos_records enable row level security;
drop policy if exists hos_member_all on public.hos_records;
create policy hos_member_all on public.hos_records for all using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
drop policy if exists hos_module on public.hos_records;
create policy hos_module on public.hos_records as restrictive for all using (public.apex_ws_type(workspace_id) = 'hospital') with check (public.apex_ws_type(workspace_id) = 'hospital');
drop policy if exists hos_device_lock on public.hos_records;
create policy hos_device_lock on public.hos_records as restrictive for all using (public.jouya_device_ok(workspace_id)) with check (public.jouya_device_ok(workspace_id));
drop policy if exists hos_role_ins on public.hos_records;
create policy hos_role_ins on public.hos_records as restrictive for insert with check (public.apex_can_write(workspace_id));
drop policy if exists hos_role_upd on public.hos_records;
create policy hos_role_upd on public.hos_records as restrictive for update using (public.apex_can_write(workspace_id)) with check (public.apex_can_write(workspace_id));
drop policy if exists hos_role_del on public.hos_records;
create policy hos_role_del on public.hos_records as restrictive for delete using (public.apex_can_write(workspace_id));
grant select, insert, update, delete on public.hos_records to authenticated;
