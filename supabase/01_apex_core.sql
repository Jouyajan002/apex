-- ═══════════════════════════════════════════════════════════════════════════
--  APEX — مرحلهٔ ۱: هستهٔ مشترکِ پلتفرم در پروژهٔ Supabase واحد
--  پروژه: osddigmzfrxiryzerlro (پروژهٔ فعلیِ استور منیجر)
--  ---------------------------------------------------------------------------
--  قاعده‌ها:
--   • فقط افزودنی: هیچ جدول، ستون یا داده‌ای حذف یا جابه‌جا نمی‌شود.
--   • نسخه‌های نصب‌شدهٔ فعلی (استور 1.7.0) بدون هیچ تغییری کار می‌کنند.
--   • اجرای دوباره بی‌خطر است (idempotent).
--   • سه تابعِ قدیمی (bootstrap_workspace، check_license، claim_license) فقط یک
--     شرطِ «نوعِ کسب‌وکار» می‌گیرند؛ برای داده‌های فعلی (همه store) خروجی‌شان
--     دقیقاً همان قبلی است.
--  پیش از اجرا: از Database → Backups یک نسخهٔ پشتیبان بگیرید.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ─────────────────────────── ۱) فهرست ماژول‌ها ───────────────────────────
create table if not exists public.apex_modules (
    id         text primary key,                 -- store | pump | …
    name_fa    text not null,
    default_ws_name text not null,
    active     boolean not null default true,
    sort       int not null default 0,
    created_at timestamptz not null default now()
);
insert into public.apex_modules (id, name_fa, default_ws_name, sort) values
    ('store', 'اپیکس استور منیجر', 'فروشگاه من', 1),
    ('pump',  'اپیکس پمپ استیشن',  'پمپ استیشن من', 2)
on conflict (id) do nothing;
alter table public.apex_modules enable row level security;
drop policy if exists apex_modules_read on public.apex_modules;
create policy apex_modules_read on public.apex_modules for select to anon, authenticated using (true);
grant select on public.apex_modules to anon, authenticated;

-- ─────────────── ۲) نوعِ کسب‌وکار روی فضای کاری و لایسنس ───────────────
-- همهٔ ردیف‌های فعلی خودکار «store» می‌گیرند (پیش‌فرض).
alter table public.workspaces add column if not exists business_type text not null default 'store';
alter table public.licenses   add column if not exists business_type text not null default 'store';
alter table public.licenses   add column if not exists legacy_source text;   -- مثلاً pump_project برای کدهای منتقل‌شده

-- «کدِ فعال‌سازیِ مشترک»: business_type خالی (NULL) = کد برای هر نوعِ کسب‌وکار معتبر است و هنگامِ
-- فعال‌سازی به نوعِ همان فضای کاری بسته می‌شود. کدهای تازه به‌طورِ پیش‌فرض مشترک‌اند.
-- ردیف‌های موجود تغییر نمی‌کنند (کدهای مصرف‌شده همان نوعِ خودشان را دارند). برای مشترک کردنِ
-- کدهای «مصرف‌نشدهٔ» فعلی، فایلِ اختیاریِ 04_apex_shared_codes.sql را ببینید.
alter table public.licenses alter column business_type drop not null;
alter table public.licenses alter column business_type set default null;

do $$ begin
    if not exists (select 1 from pg_constraint where conname = 'workspaces_business_type_fkey') then
        alter table public.workspaces add constraint workspaces_business_type_fkey
            foreign key (business_type) references public.apex_modules(id);
    end if;
    if not exists (select 1 from pg_constraint where conname = 'licenses_business_type_fkey') then
        alter table public.licenses add constraint licenses_business_type_fkey
            foreign key (business_type) references public.apex_modules(id);
    end if;
end $$;

-- نوعِ فضای کاری بعد از ساخته شدن از سمت برنامه عوض نمی‌شود (فقط از داشبورد/SQL).
create or replace function public.apex_guard_ws_type()
returns trigger language plpgsql as $$
begin
    if new.business_type is distinct from old.business_type
       and current_user in ('anon', 'authenticated') then
        raise exception 'business_type_locked' using errcode = '42501';
    end if;
    return new;
end $$;
drop trigger if exists apex_guard_ws_type on public.workspaces;
create trigger apex_guard_ws_type before update on public.workspaces
    for each row execute function public.apex_guard_ws_type();

-- ─────────────────────────── ۳) نقش‌ها و صلاحیت‌ها ───────────────────────────
create table if not exists public.apex_permissions (
    id      text primary key,
    name_fa text not null,
    sort    int not null default 0
);
create table if not exists public.apex_roles (
    id        text primary key,
    name_fa   text not null,
    sort      int not null default 0,
    is_system boolean not null default true
);
create table if not exists public.apex_role_permissions (
    role_id       text not null references public.apex_roles(id) on delete cascade,
    permission_id text not null references public.apex_permissions(id) on delete cascade,
    primary key (role_id, permission_id)
);

insert into public.apex_permissions (id, name_fa, sort) values
    ('sales.create',            'ثبت فروش و دریافت', 1),
    ('purchases.create',        'ثبت خرید و پرداخت', 2),
    ('records.edit_delete',     'ویرایش و حذف بل‌های قبلی', 3),
    ('finance.manage',          'صندوق، مصارف و تبادلهٔ ارز', 4),
    ('inventory.manage',        'اجناس، گدام، ذخایر و قرائت میتر', 5),
    ('inventory.view',          'مشاهدهٔ اجناس، گدام و ذخایر', 6),
    ('costs.view',              'قیمت خرید و گزارش مفاد', 7),
    ('persons.manage',          'مدیریت اشخاص و کارمندان', 8),
    ('persons.create_customer', 'ثبت مشتری', 9),
    ('persons.view',            'مشاهدهٔ اشخاص', 10),
    ('settings.manage',         'تنظیمات، پشتیبان و بازیابی', 11),
    ('data.wipe',               'حذف کامل دیتابیس', 12),
    ('license.manage',          'لایسنس', 13),
    ('roles.manage',            'نقش‌ها و اعضا', 14)
on conflict (id) do nothing;

insert into public.apex_roles (id, name_fa, sort) values
    ('owner',       'مالک', 1),
    ('manager',     'مدیر', 2),
    ('accountant',  'حسابدار', 3),
    ('cashier',     'فروشنده / صندوق‌دار', 4),
    ('storekeeper', 'انباردار / متصدی پمپ', 5),
    ('viewer',      'بیننده', 6)
on conflict (id) do nothing;

insert into public.apex_role_permissions (role_id, permission_id)
select 'owner', id from public.apex_permissions
on conflict do nothing;
insert into public.apex_role_permissions (role_id, permission_id) values
    ('manager','sales.create'), ('manager','purchases.create'), ('manager','records.edit_delete'),
    ('manager','finance.manage'), ('manager','inventory.manage'), ('manager','inventory.view'),
    ('manager','costs.view'), ('manager','persons.manage'), ('manager','persons.create_customer'),
    ('manager','persons.view'), ('manager','settings.manage'),
    ('accountant','sales.create'), ('accountant','purchases.create'), ('accountant','records.edit_delete'),
    ('accountant','finance.manage'), ('accountant','inventory.view'), ('accountant','costs.view'),
    ('accountant','persons.manage'), ('accountant','persons.create_customer'), ('accountant','persons.view'),
    ('cashier','sales.create'), ('cashier','inventory.view'), ('cashier','persons.create_customer'),
    ('cashier','persons.view'),
    ('storekeeper','inventory.manage'), ('storekeeper','inventory.view'),
    ('viewer','inventory.view'), ('viewer','costs.view'), ('viewer','persons.view')
on conflict do nothing;

alter table public.apex_permissions      enable row level security;
alter table public.apex_roles            enable row level security;
alter table public.apex_role_permissions enable row level security;
drop policy if exists apex_permissions_read on public.apex_permissions;
drop policy if exists apex_roles_read on public.apex_roles;
drop policy if exists apex_role_permissions_read on public.apex_role_permissions;
create policy apex_permissions_read      on public.apex_permissions      for select to authenticated using (true);
create policy apex_roles_read            on public.apex_roles            for select to authenticated using (true);
create policy apex_role_permissions_read on public.apex_role_permissions for select to authenticated using (true);
grant select on public.apex_permissions, public.apex_roles, public.apex_role_permissions to authenticated;

-- نقشِ اعضا باید یکی از نقش‌های تعریف‌شده باشد (همهٔ اعضای فعلی owner هستند).
do $$ begin
    if not exists (select 1 from pg_constraint where conname = 'workspace_members_role_fkey') then
        alter table public.workspace_members add constraint workspace_members_role_fkey
            foreign key (role) references public.apex_roles(id);
    end if;
end $$;

-- ─────────────────────────── ۴) تاریخچهٔ کارهای حساس ───────────────────────────
create table if not exists public.apex_audit_log (
    id           bigserial primary key,
    workspace_id uuid references public.workspaces(id) on delete cascade,
    actor        uuid,
    action       text not null,
    detail       jsonb not null default '{}'::jsonb,
    device_key   text,
    created_at   timestamptz not null default now()
);
create index if not exists apex_audit_log_ws_idx on public.apex_audit_log (workspace_id, created_at desc);
alter table public.apex_audit_log enable row level security;
-- خواندن و نوشتن فقط از راهِ توابع (security definer)؛ هیچ دسترسیِ مستقیم.

-- ─────────────────────────── ۵) بسته‌های بروزرسانیِ مستقیم ───────────────────────────
create table if not exists public.apex_bundles (
    id           bigserial primary key,
    module       text not null,                      -- core | store | pump | …
    platform     text not null default 'all',        -- all | android | windows | web
    version      text not null,                      -- مثلاً 1.8.0
    version_code int  not null,                      -- عدد صعودی برای مقایسه
    url          text not null,                      -- آدرس فایل zip بسته
    sha256       text not null,
    signature    text not null,                      -- امضای Ed25519 (base64) روی sha256
    min_shell    int  not null default 0,            -- کمترین نسخهٔ پوسته‌ای که این بسته را می‌پذیرد
    rollout_pct  int  not null default 100 check (rollout_pct between 0 and 100),
    notes        text not null default '',
    active       boolean not null default true,
    created_at   timestamptz not null default now(),
    unique (module, platform, version_code)
);
alter table public.apex_bundles enable row level security;
-- فقط از راهِ apex_bundle_manifest خوانده می‌شود.

-- ─────────────────────────── ۶) توابعِ کمکی ───────────────────────────
create or replace function public.apex_ws_type(p_ws uuid)
returns text language sql stable security definer set search_path = public as $$
    select w.business_type from public.workspaces w where w.id = p_ws;
$$;

create or replace function public.apex_member_role(p_ws uuid)
returns text language sql stable security definer set search_path = public as $$
    select m.role from public.workspace_members m
     where m.workspace_id = p_ws and m.user_id = auth.uid();
$$;

create or replace function public.apex_has_perm(p_ws uuid, p_perm text)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.workspace_members m
          join public.apex_role_permissions rp on rp.role_id = m.role
         where m.workspace_id = p_ws and m.user_id = auth.uid() and rp.permission_id = p_perm);
$$;

-- «بیننده» نمی‌نویسد؛ بقیهٔ نقش‌ها مثل امروز.
create or replace function public.apex_can_write(p_ws uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select coalesce(public.apex_member_role(p_ws), '') <> 'viewer';
$$;

create or replace function public._apex_audit(p_ws uuid, p_action text, p_detail jsonb)
returns void language sql security definer set search_path = public as $$
    insert into public.apex_audit_log (workspace_id, actor, action, detail, device_key)
    values (p_ws, auth.uid(), p_action, coalesce(p_detail, '{}'::jsonb),
            nullif(left(coalesce((nullif(current_setting('request.headers', true), '')::json) ->> 'x-jouya-device', ''), 64), ''));
$$;

-- ─────────────── ۷) جدول‌های همگام‌سازیِ پمپ استیشن (همان الگوی جدول‌های فعلی) ───────────────
do $$
declare t text;
begin
    foreach t in array array['meters', 'meter_readings'] loop
        execute format($f$
            create table if not exists public.%1$I (
                id           uuid        not null default gen_random_uuid() primary key,
                workspace_id uuid        not null references public.workspaces(id) on delete cascade,
                record_id    text        not null,
                data         jsonb       not null,
                revision     bigint      not null default 1,
                updated_at   timestamptz not null default now(),
                created_at   timestamptz not null default now(),
                deleted_at   timestamptz,
                device_key   text,
                user_id      uuid references auth.users(id),
                unique (workspace_id, record_id)
            )$f$, t);
        execute format('create index if not exists %I on public.%I (workspace_id, updated_at)', t || '_ws_updated_idx', t);
        execute format('alter table public.%I enable row level security', t);
        execute format('drop trigger if exists trg_row_meta on public.%I', t);
        execute format('create trigger trg_row_meta before insert or update on public.%I for each row execute function public.set_row_meta()', t);
        execute format('drop policy if exists %I on public.%I', t || '_member_all', t);
        execute format('create policy %I on public.%I for all using (public.is_member(workspace_id)) with check (public.is_member(workspace_id))', t || '_member_all', t);
        execute format('drop policy if exists %I on public.%I', t || '_device_lock', t);
        execute format('create policy %I on public.%I as restrictive for all to authenticated using (public.jouya_device_ok(workspace_id)) with check (public.jouya_device_ok(workspace_id))', t || '_device_lock', t);
        -- بررسیِ ماژول در سرور: این دو جدول فقط برای فضای کاریِ پمپ
        execute format('drop policy if exists %I on public.%I', t || '_module_pump', t);
        execute format($p$create policy %I on public.%I as restrictive for all to authenticated using (public.apex_ws_type(workspace_id) = 'pump') with check (public.apex_ws_type(workspace_id) = 'pump')$p$, t || '_module_pump', t);
        execute format('grant select, insert, update on public.%I to authenticated', t);
        if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
            execute format('alter publication supabase_realtime add table public.%I', t);
        end if;
    end loop;
end $$;

-- ─────────────── ۸) «بیننده» در سرور هم نمی‌تواند بنویسد (همهٔ جدول‌های داده) ───────────────
do $$
declare t text;
begin
    foreach t in array array['transactions','products','persons','expenses','cashboxes','cashbox_transactions',
                             'returns','warehouses','warehouse_transfers','services','currencies','exchange_rates',
                             'store_settings','meters','meter_readings'] loop
        execute format('drop policy if exists %I on public.%I', t || '_role_ins', t);
        execute format('drop policy if exists %I on public.%I', t || '_role_upd', t);
        execute format('drop policy if exists %I on public.%I', t || '_role_del', t);
        execute format('create policy %I on public.%I as restrictive for insert to authenticated with check (public.apex_can_write(workspace_id))', t || '_role_ins', t);
        execute format('create policy %I on public.%I as restrictive for update to authenticated using (public.apex_can_write(workspace_id)) with check (public.apex_can_write(workspace_id))', t || '_role_upd', t);
        execute format('create policy %I on public.%I as restrictive for delete to authenticated using (public.apex_can_write(workspace_id))', t || '_role_del', t);
    end loop;
end $$;

-- پمپ استیشن در «پاکسازی پیشرفته» تعارض‌های ابریِ خودش را حذف می‌کند (RLS: فقط فضای کاریِ خودش).
grant delete on public.sync_conflicts to authenticated;

-- ─────────────── ۹) سه تابعِ قدیمی: فقط شرطِ نوعِ کسب‌وکار اضافه شد ───────────────
-- bootstrap_workspace: نسخهٔ قدیمیِ استور همیشه فضای «فروشگاه» را بگیرد، نه پمپ.
create or replace function public.bootstrap_workspace(p_name text default 'فروشگاه من'::text)
returns uuid language plpgsql security definer set search_path = public as $function$
declare
    ws_id uuid;
begin
    if auth.uid() is null then
        raise exception 'unauthenticated';
    end if;

    -- اگر کاربر از قبل workspaceِ «فروشگاه» دارد، همان را بده (idempotent).
    -- نسخهٔ قدیمیِ استور فقط فروشگاه می‌شناسد؛ پس فضای پمپ هرگز به آن داده نمی‌شود.
    select w.id into ws_id from public.workspaces w
        where w.owner_id = auth.uid() and w.business_type = 'store'
        order by w.created_at limit 1;
    if ws_id is not null then
        return ws_id;
    end if;

    insert into public.workspaces (owner_id, name, business_type)
        values (auth.uid(), coalesce(p_name, 'فروشگاه من'), 'store')
        returning id into ws_id;

    insert into public.workspace_members (workspace_id, user_id, role)
        values (ws_id, auth.uid(), 'owner')
        on conflict do nothing;

    return ws_id;
end $function$;

-- check_license (فرمِ ثبت‌نامِ نسخهٔ قدیمیِ استور): کدِ ماژولِ دیگر برای آن معتبر نیست.
create or replace function public.check_license(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $function$
declare
    lic public.licenses;
begin
    select * into lic from public.licenses where code = upper(trim(p_code));
    if lic.id is null then
        return jsonb_build_object('valid', false, 'error', 'not_found');
    end if;
    if lic.business_type is not null and lic.business_type <> 'store' then
        return jsonb_build_object('valid', false, 'error', 'wrong_type', 'business_type', lic.business_type);
    end if;
    if not lic.active then
        return jsonb_build_object('valid', false, 'error', 'inactive');
    end if;
    if lic.expires_at is not null and lic.expires_at < current_date then
        return jsonb_build_object('valid', false, 'error', 'expired');
    end if;
    if lic.workspace_id is not null then
        return jsonb_build_object('valid', false, 'error', 'already_used');
    end if;
    return jsonb_build_object('valid', true, 'expires_at', lic.expires_at);
end $function$;

-- claim_license: کد فقط روی فضای کاریِ هم‌نوعِ خودش بسته می‌شود.
create or replace function public.claim_license(p_code text, p_workspace uuid)
returns jsonb language plpgsql security definer set search_path = public as $function$
declare
    lic public.licenses;
begin
    if auth.uid() is null then
        return jsonb_build_object('ok', false, 'error', 'unauthenticated');
    end if;
    if not public.is_member(p_workspace) then
        return jsonb_build_object('ok', false, 'error', 'not_workspace_member');
    end if;

    select * into lic from public.licenses
        where code = upper(trim(p_code)) for update;

    if lic.id is null then
        return jsonb_build_object('ok', false, 'error', 'not_found');
    end if;
    -- کدِ مشترک (نوع خالی) برای هر نوع معتبر است؛ کدِ نوع‌دار فقط برای همان نوع.
    if lic.business_type is not null and lic.business_type is distinct from public.apex_ws_type(p_workspace) then
        return jsonb_build_object('ok', false, 'error', 'wrong_type', 'business_type', lic.business_type);
    end if;
    if not lic.active then
        return jsonb_build_object('ok', false, 'error', 'inactive');
    end if;
    if lic.expires_at is not null and lic.expires_at < current_date then
        return jsonb_build_object('ok', false, 'error', 'expired');
    end if;
    -- اگر قبلاً به workspace دیگری بسته شده، رد کن (یکبار مصرف در سطحِ فروشگاه)
    if lic.workspace_id is not null and lic.workspace_id <> p_workspace then
        return jsonb_build_object('ok', false, 'error', 'already_used');
    end if;

    update public.licenses
        set workspace_id  = p_workspace,
            claimed_by    = auth.uid(),
            claimed_at    = coalesce(claimed_at, now()),
            business_type = coalesce(business_type, public.apex_ws_type(p_workspace))   -- کدِ مشترک به همین نوع بسته می‌شود
        where id = lic.id;

    return jsonb_build_object('ok', true, 'expires_at', lic.expires_at,
                             'max_devices', lic.max_devices);
end $function$;

-- ─────────────────────────── ۱۰) توابعِ تازهٔ اپیکس ───────────────────────────
-- بررسیِ کد با نوعِ کسب‌وکار (فرمِ ثبت‌نامِ اپیکس). p_type خالی = هر نوع.
create or replace function public.apex_check_license(p_code text, p_type text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare lic public.licenses;
begin
    select * into lic from public.licenses where code = upper(trim(coalesce(p_code, '')));
    if lic.id is null then return jsonb_build_object('valid', false, 'error', 'not_found'); end if;
    if p_type is not null and lic.business_type is not null and lic.business_type <> p_type then
        return jsonb_build_object('valid', false, 'error', 'wrong_type', 'business_type', lic.business_type);
    end if;
    if not lic.active then return jsonb_build_object('valid', false, 'error', 'inactive', 'business_type', lic.business_type); end if;
    if lic.expires_at is not null and lic.expires_at < current_date then
        return jsonb_build_object('valid', false, 'error', 'expired', 'business_type', lic.business_type);
    end if;
    if lic.workspace_id is not null then
        return jsonb_build_object('valid', false, 'error', 'already_used', 'business_type', lic.business_type);
    end if;
    return jsonb_build_object('valid', true, 'expires_at', lic.expires_at,
                              'business_type', coalesce(lic.business_type, p_type), 'shared', lic.business_type is null,
                              'plan', lic.plan, 'mode', lic.mode, 'max_devices', lic.max_devices);
end $$;

-- فضای کاری از نوعِ مشخص را برمی‌گرداند یا می‌سازد.
create or replace function public.apex_bootstrap_workspace(p_type text, p_name text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_mod public.apex_modules;
    v_ws  uuid;
    v_new boolean := false;
begin
    if v_uid is null then return jsonb_build_object('ok', false, 'error', 'unauthenticated'); end if;
    select * into v_mod from public.apex_modules where id = p_type and active;
    if not found then return jsonb_build_object('ok', false, 'error', 'bad_type'); end if;

    select w.id into v_ws from public.workspaces w
     where w.owner_id = v_uid and w.business_type = p_type
     order by w.created_at limit 1;
    -- عضوِ فضای کاریِ دیگری (کارمندی که مالک اضافه‌اش کرده) → همان فضا؛ فضای تازه ساخته نمی‌شود.
    if v_ws is null then
        select w.id into v_ws from public.workspace_members m
          join public.workspaces w on w.id = m.workspace_id
         where m.user_id = v_uid and w.business_type = p_type
         order by m.created_at nulls last, w.created_at limit 1;
        if v_ws is not null then
            return jsonb_build_object('ok', true, 'workspace_id', v_ws, 'business_type', p_type, 'created', false,
                                      'role', public.apex_member_role(v_ws));
        end if;
    end if;
    if v_ws is null then
        insert into public.workspaces (owner_id, name, business_type)
        values (v_uid, coalesce(nullif(btrim(p_name), ''), v_mod.default_ws_name), p_type)
        returning id into v_ws;
        v_new := true;
    end if;
    insert into public.workspace_members (workspace_id, user_id, role)
    values (v_ws, v_uid, 'owner') on conflict do nothing;
    if v_new then perform public._apex_audit(v_ws, 'workspace.created', jsonb_build_object('business_type', p_type)); end if;
    return jsonb_build_object('ok', true, 'workspace_id', v_ws, 'business_type', p_type, 'created', v_new);
end $$;

-- فعال‌سازیِ کد روی فضای کاری با بررسیِ نوع؛ خروجی همان claim_license + نوع.
create or replace function public.apex_claim_license(p_code text, p_workspace uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
    r := public.claim_license(p_code, p_workspace);
    if (r->>'ok')::boolean then
        perform public._apex_audit(p_workspace, 'license.claimed', jsonb_build_object('code_tail', right(upper(trim(p_code)), 4)));
    end if;
    return r || jsonb_build_object('business_type', public.apex_ws_type(p_workspace));
end $$;

-- همهٔ فضاهای کاریِ کاربر با نوع، نقش، صلاحیت‌ها و وضعیتِ لایسنس.
create or replace function public.apex_my_workspaces()
returns jsonb language sql stable security definer set search_path = public as $$
    select coalesce(jsonb_agg(x order by x->>'created_at'), '[]'::jsonb) from (
        select jsonb_build_object(
            'workspace_id', w.id, 'name', w.name, 'business_type', w.business_type,
            'is_owner', w.owner_id = auth.uid(), 'role', m.role, 'created_at', w.created_at,
            'permissions', coalesce((select jsonb_agg(rp.permission_id order by rp.permission_id)
                                       from public.apex_role_permissions rp where rp.role_id = m.role), '[]'::jsonb),
            'license', (select jsonb_build_object('active', l.active, 'expires_at', l.expires_at,
                                'expired', (l.expires_at is not null and l.expires_at < current_date),
                                'plan', l.plan, 'mode', l.mode, 'max_devices', l.max_devices,
                                'business_type', l.business_type, 'claimed_at', l.claimed_at)
                          from public.licenses l where l.workspace_id = w.id
                         order by l.active desc, l.expires_at desc nulls first limit 1),
            'server_today', current_date) as x
          from public.workspace_members m
          join public.workspaces w on w.id = m.workspace_id
         where m.user_id = auth.uid()) s;
$$;

-- اعضا: افزودن کارمند با ایمیلِ حسابِ موجودش، تغییر نقش، حذف، فهرست.
create or replace function public.apex_add_member(p_ws uuid, p_email text, p_role text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
    if not public.apex_has_perm(p_ws, 'roles.manage') then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
    if p_role = 'owner' or not exists (select 1 from public.apex_roles where id = p_role) then
        return jsonb_build_object('ok', false, 'error', 'bad_role');
    end if;
    select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, ''))) limit 1;
    if v_user is null then return jsonb_build_object('ok', false, 'error', 'user_not_found'); end if;
    if exists (select 1 from public.workspace_members where workspace_id = p_ws and user_id = v_user) then
        return jsonb_build_object('ok', false, 'error', 'already_member');
    end if;
    insert into public.workspace_members (workspace_id, user_id, role) values (p_ws, v_user, p_role);
    perform public._apex_audit(p_ws, 'member.added', jsonb_build_object('user_id', v_user, 'role', p_role));
    return jsonb_build_object('ok', true, 'user_id', v_user);
end $$;

create or replace function public.apex_set_member_role(p_ws uuid, p_user uuid, p_role text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_old text; v_owner uuid;
begin
    if not public.apex_has_perm(p_ws, 'roles.manage') then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
    if not exists (select 1 from public.apex_roles where id = p_role) then return jsonb_build_object('ok', false, 'error', 'bad_role'); end if;
    select owner_id into v_owner from public.workspaces where id = p_ws;
    if p_user = v_owner then return jsonb_build_object('ok', false, 'error', 'owner_fixed'); end if;
    if p_role = 'owner' then return jsonb_build_object('ok', false, 'error', 'bad_role'); end if;
    select role into v_old from public.workspace_members where workspace_id = p_ws and user_id = p_user for update;
    if v_old is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
    update public.workspace_members set role = p_role where workspace_id = p_ws and user_id = p_user;
    perform public._apex_audit(p_ws, 'member.role_changed', jsonb_build_object('user_id', p_user, 'from', v_old, 'to', p_role));
    return jsonb_build_object('ok', true, 'from', v_old, 'to', p_role);
end $$;

create or replace function public.apex_remove_member(p_ws uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
    if not public.apex_has_perm(p_ws, 'roles.manage') then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
    select owner_id into v_owner from public.workspaces where id = p_ws;
    if p_user = v_owner then return jsonb_build_object('ok', false, 'error', 'owner_fixed'); end if;
    delete from public.workspace_members where workspace_id = p_ws and user_id = p_user;
    if not found then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
    perform public._apex_audit(p_ws, 'member.removed', jsonb_build_object('user_id', p_user));
    return jsonb_build_object('ok', true);
end $$;

create or replace function public.apex_list_members(p_ws uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
    if not public.apex_has_perm(p_ws, 'roles.manage') then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
    return jsonb_build_object('ok', true, 'members', coalesce((
        select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', u.email, 'role', m.role,
                         'is_owner', m.user_id = w.owner_id, 'joined_at', m.created_at) order by m.created_at)
          from public.workspace_members m
          join public.workspaces w on w.id = m.workspace_id
          left join auth.users u on u.id = m.user_id
         where m.workspace_id = p_ws), '[]'::jsonb));
end $$;

-- ثبتِ رویدادِ سمتِ برنامه (مثلاً تغییرِ نقشِ دستگاه با رمزِ مدیر).
create or replace function public.apex_log(p_ws uuid, p_action text, p_detail jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
    if not public.is_member(p_ws) then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
    if p_action !~ '^client\.[a-z_.]{1,60}$' then return jsonb_build_object('ok', false, 'error', 'bad_action'); end if;
    if pg_column_size(p_detail) > 4000 then return jsonb_build_object('ok', false, 'error', 'too_big'); end if;
    perform public._apex_audit(p_ws, p_action, p_detail);
    return jsonb_build_object('ok', true);
end $$;

create or replace function public.apex_audit_list(p_ws uuid, p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
    if not public.apex_has_perm(p_ws, 'roles.manage') then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
    return jsonb_build_object('ok', true, 'items', coalesce((
        select jsonb_agg(jsonb_build_object('action', a.action, 'detail', a.detail, 'actor', a.actor,
                         'actor_email', u.email, 'device', a.device_key, 'at', a.created_at) order by a.id desc)
          from (select * from public.apex_audit_log where workspace_id = p_ws
                order by id desc limit least(greatest(coalesce(p_limit, 100), 1), 500)) a
          left join auth.users u on u.id = a.actor), '[]'::jsonb));
end $$;

-- آخرین بسته‌های مجاز برای هسته و یک ماژول (برای بروزرسانیِ مستقیم).
create or replace function public.apex_bundle_manifest(p_module text, p_platform text, p_shell int, p_device text default '')
returns jsonb language sql stable security definer set search_path = public as $$
    select coalesce(jsonb_agg(jsonb_build_object('module', b.module, 'platform', b.platform, 'version', b.version,
                    'version_code', b.version_code, 'url', b.url, 'sha256', b.sha256, 'signature', b.signature,
                    'min_shell', b.min_shell, 'notes', b.notes)), '[]'::jsonb)
      from (select distinct on (x.module) x.*
              from public.apex_bundles x
             where x.active and x.module in ('core', p_module)
               and x.platform in ('all', p_platform)
               and x.min_shell <= coalesce(p_shell, 0)
               and (abs(hashtext(coalesce(p_device, '') || ':' || x.id::text)) % 100) < x.rollout_pct
             order by x.module, x.version_code desc) b;
$$;

-- ─────────────────────────── ۱۱) دسترسی به توابع ───────────────────────────
revoke all on function public.apex_ws_type(uuid), public.apex_member_role(uuid), public.apex_has_perm(uuid, text),
    public.apex_can_write(uuid), public._apex_audit(uuid, text, jsonb), public.apex_guard_ws_type(),
    public.apex_check_license(text, text), public.apex_bootstrap_workspace(text, text),
    public.apex_claim_license(text, uuid), public.apex_my_workspaces(), public.apex_add_member(uuid, text, text),
    public.apex_set_member_role(uuid, uuid, text), public.apex_remove_member(uuid, uuid),
    public.apex_list_members(uuid), public.apex_log(uuid, text, jsonb), public.apex_audit_list(uuid, int),
    public.apex_bundle_manifest(text, text, int, text) from public;
grant execute on function public.apex_ws_type(uuid), public.apex_member_role(uuid), public.apex_has_perm(uuid, text),
    public.apex_can_write(uuid), public.apex_my_workspaces(), public.apex_bootstrap_workspace(text, text),
    public.apex_claim_license(text, uuid), public.apex_add_member(uuid, text, text),
    public.apex_set_member_role(uuid, uuid, text), public.apex_remove_member(uuid, uuid),
    public.apex_list_members(uuid), public.apex_log(uuid, text, jsonb), public.apex_audit_list(uuid, int)
    to authenticated;
grant execute on function public.apex_check_license(text, text), public.apex_bundle_manifest(text, text, int, text)
    to anon, authenticated;

commit;
