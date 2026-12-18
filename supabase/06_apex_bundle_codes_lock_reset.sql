-- APEX 2.1.16 — کدِ فعال‌سازیِ چندماژوله + بازیابیِ قفلِ برنامه توسطِ تیمِ APEX
-- هیچ ردیفِ موجودی عوض نمی‌شود. کدهای قبلی دقیقاً مثلِ قبل کار می‌کنند (اول همیشه «code» جستجو می‌شود).

-- ═════════ ۱) کدِ مشترکِ چند ماژول ═════════
-- هر ماژولِ یک کدِ مشترک یک ردیفِ جدا در licenses دارد (code = <کد>-<STORE|PUMP>، bundle_code = <کد>)،
-- پس انقضا، تعدادِ دستگاه و وضعیتِ هر ماژول جدا و مثلِ قبل از همان ردیف خوانده می‌شود.
alter table public.licenses add column if not exists bundle_code text;
create index if not exists licenses_bundle_code_idx on public.licenses (bundle_code) where bundle_code is not null;

-- بررسیِ کد در فرمِ ثبت‌نام (همان قبلی + اگر «code» نبود، ردیفِ همین ماژول از کدِ مشترک)
create or replace function public.apex_check_license(p_code text, p_type text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare lic public.licenses; c text := upper(trim(coalesce(p_code, ''))); bt text;
begin
    select * into lic from public.licenses where code = c;
    if lic.id is null and p_type is not null then
        select * into lic from public.licenses where bundle_code = c and business_type = p_type
         order by (workspace_id is null) desc, created_at limit 1;
    end if;
    if lic.id is null then
        select business_type into bt from public.licenses where bundle_code = c order by business_type limit 1;
        if bt is not null then return jsonb_build_object('valid', false, 'error', 'wrong_type', 'business_type', bt); end if;
        return jsonb_build_object('valid', false, 'error', 'not_found');
    end if;
    if p_type is not null and lic.business_type <> p_type then
        return jsonb_build_object('valid', false, 'error', 'wrong_type', 'business_type', lic.business_type);
    end if;
    if not lic.active then return jsonb_build_object('valid', false, 'error', 'inactive', 'business_type', lic.business_type); end if;
    if lic.expires_at is not null and lic.expires_at < current_date then
        return jsonb_build_object('valid', false, 'error', 'expired', 'business_type', lic.business_type);
    end if;
    if lic.workspace_id is not null then
        return jsonb_build_object('valid', false, 'error', 'already_used', 'business_type', lic.business_type);
    end if;
    return jsonb_build_object('valid', true, 'expires_at', lic.expires_at, 'business_type', lic.business_type,
                              'plan', lic.plan, 'mode', lic.mode, 'max_devices', lic.max_devices);
end $$;

-- بستنِ کد به کسب‌وکار (همان قبلی + اگر «code» نبود، ردیفِ ماژولِ همین کسب‌وکار از کدِ مشترک)
create or replace function public.claim_license(p_code text, p_workspace uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare lic public.licenses;
begin
    if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'unauthenticated'); end if;
    if not public.is_member(p_workspace) then return jsonb_build_object('ok', false, 'error', 'not_workspace_member'); end if;
    select * into lic from public.licenses where code = upper(trim(p_code)) for update;
    if lic.id is null then
        select * into lic from public.licenses
         where bundle_code = upper(trim(p_code)) and business_type = public.apex_ws_type(p_workspace)
         order by (workspace_id = p_workspace) desc nulls last, (workspace_id is null) desc, created_at
         limit 1 for update;
    end if;
    if lic.id is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
    if lic.business_type is distinct from public.apex_ws_type(p_workspace) then
        return jsonb_build_object('ok', false, 'error', 'wrong_type', 'business_type', lic.business_type);
    end if;
    if not lic.active then return jsonb_build_object('ok', false, 'error', 'inactive'); end if;
    if lic.expires_at is not null and lic.expires_at < current_date then return jsonb_build_object('ok', false, 'error', 'expired'); end if;
    if lic.workspace_id is not null and lic.workspace_id <> p_workspace then return jsonb_build_object('ok', false, 'error', 'already_used'); end if;
    update public.licenses set workspace_id = p_workspace, claimed_by = auth.uid(), claimed_at = coalesce(claimed_at, now())
     where id = lic.id;
    return jsonb_build_object('ok', true, 'expires_at', lic.expires_at, 'max_devices', lic.max_devices);
end $$;

-- فهرستِ ماژول‌های یک کد (برای صفحهٔ ساختِ حساب؛ فقط خواندنی)
create or replace function public.apex_check_bundle(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c text := upper(trim(coalesce(p_code, ''))); r jsonb;
begin
    select coalesce(jsonb_agg(jsonb_build_object(
             'business_type', l.business_type,
             'usable', (l.active and (l.expires_at is null or l.expires_at >= current_date) and l.workspace_id is null),
             'error', case when not l.active then 'inactive'
                           when l.expires_at is not null and l.expires_at < current_date then 'expired'
                           when l.workspace_id is not null then 'already_used' end,
             'expires_at', l.expires_at) order by l.business_type), '[]'::jsonb)
      into r
      from public.licenses l
     where l.code = c or (l.bundle_code = c and not exists (select 1 from public.licenses x where x.code = c));
    if jsonb_array_length(r) = 0 then return jsonb_build_object('valid', false, 'error', 'not_found'); end if;
    return jsonb_build_object('valid', exists (select 1 from jsonb_array_elements(r) e where (e->>'usable')::boolean),
                              'modules', r);
end $$;
grant execute on function public.apex_check_bundle(text) to anon, authenticated;

-- صدورِ کدِ چندماژوله (فقط ادمینِ فروشگاه؛ همان پارامترهای admin_issue_license + "modules": ["store","pump"])
create or replace function public.admin_issue_bundle(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pl public.shop_plans; v_mode text := coalesce(p->>'mode', 'online'); v_exp date; v_dev int;
        v_master text; v_mods text[]; m text;
begin
    perform public._shop_require_admin();
    select * into pl from public.shop_plans where id = p->>'plan';
    if not found then return jsonb_build_object('ok', false, 'error', 'bad_plan'); end if;
    if v_mode not in ('offline', 'online') then return jsonb_build_object('ok', false, 'error', 'bad_mode'); end if;
    select array_agg(distinct x order by x) into v_mods
      from jsonb_array_elements_text(coalesce(p->'modules', '[]'::jsonb)) x
     where exists (select 1 from public.apex_modules am where am.id = x and am.active);
    if coalesce(array_length(v_mods, 1), 0) = 0 then return jsonb_build_object('ok', false, 'error', 'bad_modules'); end if;
    v_exp := case when v_mode = 'offline' then null
                  when nullif(p->>'expires_at', '') is not null then (p->>'expires_at')::date
                  else current_date + 365 end;
    v_dev := coalesce(nullif(p->>'max_devices', '')::int, case when v_mode = 'offline' then pl.devices_offline else pl.devices_online end);
    loop
        v_master := public._shop_new_license_code();
        exit when not exists (select 1 from public.licenses where bundle_code = v_master);
    end loop;
    foreach m in array v_mods loop
        insert into public.licenses (code, bundle_code, business_type, active, expires_at, max_devices, plan, mode, source,
                                     customer_name, customer_phone, customer_email, issued_at)
        values (v_master || '-' || upper(m), v_master, m, true, v_exp, v_dev, pl.id, v_mode, 'admin',
                nullif(p->>'customer_name', ''), nullif(p->>'customer_phone', ''), nullif(lower(p->>'customer_email'), ''), now());
    end loop;
    perform public._shop_log(null, v_master, 'issued_bundle', p, 'admin:' || auth.uid()::text);
    return jsonb_build_object('ok', true, 'license', v_master, 'modules', to_jsonb(v_mods), 'expires_at', v_exp, 'max_devices', v_dev);
end $$;
grant execute on function public.admin_issue_bundle(jsonb) to authenticated;

-- ═════════ ۲) بازیابیِ قفلِ برنامه توسطِ تیمِ APEX ═════════
-- تیم برای ایمیلِ مالک یک «اجازهٔ بازکردن» می‌سازد؛ صفحهٔ قفل روی دستگاهِ همان مالک (با اینترنت)
-- آن را یک‌بار مصرف می‌کند و فقط قفلِ همان دستگاه برداشته می‌شود (هیچ داده‌ای پاک نمی‌شود).
create table if not exists public.apex_lock_resets (
    id bigserial primary key,
    workspace_id uuid not null references public.workspaces(id) on delete cascade,
    created_by uuid,
    note text,
    created_at timestamptz not null default now(),
    used_at timestamptz,
    used_device text
);
alter table public.apex_lock_resets enable row level security;   -- بی‌policy: فقط از راهِ تابع‌های زیر

create or replace function public.admin_lock_reset(p_email text, p_type text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := 0; w record;
begin
    perform public._shop_require_admin();
    for w in select ws.id from public.workspaces ws join auth.users u on u.id = ws.owner_id
              where lower(u.email) = lower(trim(coalesce(p_email, ''))) and (p_type is null or ws.business_type = p_type) loop
        insert into public.apex_lock_resets (workspace_id, created_by, note) values (w.id, auth.uid(), nullif(p_note, ''));
        n := n + 1;
    end loop;
    return jsonb_build_object('ok', n > 0, 'workspaces', n);
end $$;
grant execute on function public.admin_lock_reset(text, text, text) to authenticated;

create or replace function public.apex_lock_reset_take(p_ws uuid, p_device text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.apex_lock_resets;
begin
    if auth.uid() is null or not public.is_member(p_ws) then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
    if coalesce(public.apex_member_role(p_ws), '') <> 'owner' then return jsonb_build_object('ok', true, 'reset', false); end if;
    select * into r from public.apex_lock_resets
     where workspace_id = p_ws and used_at is null and created_at > now() - interval '7 days'
     order by created_at limit 1 for update skip locked;
    if r.id is null then return jsonb_build_object('ok', true, 'reset', false); end if;
    update public.apex_lock_resets set used_at = now(), used_device = left(coalesce(p_device, ''), 64) where id = r.id;
    perform public._apex_audit(p_ws, 'lock.reset_by_team', jsonb_build_object('device', left(coalesce(p_device, ''), 64)));
    return jsonb_build_object('ok', true, 'reset', true);
end $$;
grant execute on function public.apex_lock_reset_take(uuid, text) to authenticated;
