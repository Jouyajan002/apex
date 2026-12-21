-- APEX 2.1.23 — «اپیکس ایجوکیشن» + افزودنِ برنامهٔ تازه به حسابِ موجود + واتساپِ خودکارِ والدین
-- افزایشی و قابلِ اجرای دوباره. هیچ ردیف یا ستونِ موجودی تغییر نمی‌کند.

-- ═════════ ۱) برنامهٔ تازه ═════════
insert into public.apex_modules (id, name_fa, default_ws_name, active, sort)
values ('education', 'اپیکس ایجوکیشن', 'مکتبِ من', true, 3)
on conflict (id) do nothing;

-- ═════════ ۲) دادهٔ ایجوکیشن (یک جدولِ همگام برای همهٔ بخش‌ها) ═════════
create table if not exists public.edu_records (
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
create index if not exists edu_records_ws_updated_idx on public.edu_records (workspace_id, updated_at);

create or replace function public._edu_touch() returns trigger language plpgsql as $$
begin
    new.updated_at := clock_timestamp();
    if tg_op = 'UPDATE' then new.revision := coalesce(old.revision, 0) + 1; new.created_at := old.created_at; new.workspace_id := old.workspace_id; end if;
    return new;
end $$;
drop trigger if exists edu_records_touch on public.edu_records;
create trigger edu_records_touch before insert or update on public.edu_records for each row execute function public._edu_touch();

alter table public.edu_records enable row level security;
drop policy if exists edu_member_all on public.edu_records;
create policy edu_member_all on public.edu_records for all using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
drop policy if exists edu_module on public.edu_records;
create policy edu_module on public.edu_records as restrictive for all using (public.apex_ws_type(workspace_id) = 'education') with check (public.apex_ws_type(workspace_id) = 'education');
drop policy if exists edu_device_lock on public.edu_records;
create policy edu_device_lock on public.edu_records as restrictive for all using (public.jouya_device_ok(workspace_id)) with check (public.jouya_device_ok(workspace_id));
drop policy if exists edu_role_ins on public.edu_records;
create policy edu_role_ins on public.edu_records as restrictive for insert with check (public.apex_can_write(workspace_id));
drop policy if exists edu_role_upd on public.edu_records;
create policy edu_role_upd on public.edu_records as restrictive for update using (public.apex_can_write(workspace_id)) with check (public.apex_can_write(workspace_id));
drop policy if exists edu_role_del on public.edu_records;
create policy edu_role_del on public.edu_records as restrictive for delete using (public.apex_can_write(workspace_id));
grant select, insert, update, delete on public.edu_records to authenticated;

-- ═════════ ۳) برنامه‌هایی که تیمِ APEX بعداً برای همین حساب فعال کرده است ═════════
--  کدی که هنوز مصرف نشده و یا به ایمیلِ همین حساب صادر شده، یا عضوِ همان «کدِ مشترکی» است که
--  این حساب قبلاً با آن فعال شده است. فقط خواندنی؛ فعال‌سازی با همان apex_bootstrap_workspace + claim_license.
create or replace function public.apex_available_modules()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_email text; r jsonb;
begin
    if v_uid is null then return '[]'::jsonb; end if;
    select lower(email) into v_email from auth.users where id = v_uid;
    with mine as (
        select l.code, l.bundle_code from public.licenses l
          join public.workspaces w on w.id = l.workspace_id
         where w.owner_id = v_uid
    ), keys as (
        select code k from mine union select bundle_code from mine where bundle_code is not null
    )
    select coalesce(jsonb_agg(jsonb_build_object('business_type', l.business_type, 'code', l.code, 'expires_at', l.expires_at,
                                                 'name', m.name_fa) order by m.sort), '[]'::jsonb)
      into r
      from public.licenses l
      join public.apex_modules m on m.id = l.business_type and m.active
     where l.workspace_id is null and l.active
       and (l.expires_at is null or l.expires_at >= current_date)
       and (lower(coalesce(l.customer_email, '')) = coalesce(v_email, '-') or l.bundle_code in (select k from keys))
       and not exists (select 1 from public.workspaces w2 where w2.owner_id = v_uid and w2.business_type = l.business_type
                         and exists (select 1 from public.licenses l2 where l2.workspace_id = w2.id and l2.active
                                       and (l2.expires_at is null or l2.expires_at >= current_date)));
    return r;
end $$;
grant execute on function public.apex_available_modules() to authenticated;

-- ═════════ ۴) ادمین: افزودنِ یک یا چند برنامه به حسابِ یک مشتری (با تأییدِ سرور) ═════════
--  p: {"email": "...", "modules": ["education"], "expires_at": "2027-12-31" (اختیاری), "max_devices": 2 (اختیاری)}
--     یا {"code": "<کدِ فعلیِ مشتری>", "modules": [...]}
--  برای هر برنامه یک ردیفِ تازه در licenses با bundle_code = همان کدِ اصلیِ مشتری ساخته می‌شود؛
--  ردیف‌های قبلیِ مشتری دست نمی‌خورند. برنامهٔ مشتری خودش برنامهٔ تازه را نشان می‌دهد.
create or replace function public.admin_add_module(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_email text := lower(nullif(trim(coalesce(p->>'email', '')), '')); v_code text := upper(nullif(trim(coalesce(p->>'code', '')), ''));
        base public.licenses; v_master text; m text; v_mods text[]; out jsonb := '[]'::jsonb; v_new text; v_uid uuid;
begin
    perform public._shop_require_admin();
    select array_agg(distinct x) into v_mods from jsonb_array_elements_text(coalesce(p->'modules', '[]'::jsonb)) x
     where exists (select 1 from public.apex_modules am where am.id = x and am.active);
    if coalesce(array_length(v_mods, 1), 0) = 0 then return jsonb_build_object('ok', false, 'error', 'bad_modules'); end if;
    if v_code is not null then
        select * into base from public.licenses where code = v_code or bundle_code = v_code order by (code = v_code) desc, created_at limit 1;
    elsif v_email is not null then
        select id into v_uid from auth.users where lower(email) = v_email;
        select l.* into base from public.licenses l
          left join public.workspaces w on w.id = l.workspace_id
         where lower(coalesce(l.customer_email, '')) = v_email or (v_uid is not null and (l.claimed_by = v_uid or w.owner_id = v_uid))
         order by (l.workspace_id is not null) desc, l.created_at desc limit 1;
    end if;
    if base.id is null then return jsonb_build_object('ok', false, 'error', 'customer_not_found'); end if;
    v_master := coalesce(base.bundle_code, base.code);
    if v_email is null then
        select lower(u.email) into v_email from auth.users u where u.id = coalesce(base.claimed_by, (select owner_id from public.workspaces where id = base.workspace_id));
        v_email := coalesce(v_email, lower(base.customer_email));
    end if;
    foreach m in array v_mods loop
        v_new := v_master || '-' || upper(m);
        if exists (select 1 from public.licenses where code = v_new) then
            out := out || jsonb_build_object('module', m, 'code', v_new, 'status', 'exists');
            continue;
        end if;
        insert into public.licenses (code, bundle_code, business_type, active, expires_at, max_devices, plan, mode, source,
                                     customer_name, customer_phone, customer_email, issued_at)
        values (v_new, v_master, m, true,
                case when nullif(p->>'expires_at', '') is not null then (p->>'expires_at')::date else base.expires_at end,
                coalesce(nullif(p->>'max_devices', '')::int, base.max_devices), base.plan, base.mode, 'admin_add',
                base.customer_name, base.customer_phone, v_email, now());
        out := out || jsonb_build_object('module', m, 'code', v_new, 'status', 'created');
    end loop;
    perform public._shop_log(null, v_master, 'added_modules', p, 'admin:' || auth.uid()::text);
    return jsonb_build_object('ok', true, 'master', v_master, 'email', v_email, 'modules', out);
end $$;
grant execute on function public.admin_add_module(jsonb) to authenticated;

-- فهرستِ برنامه‌ها (برای صفحهٔ ادمین)
create or replace function public.apex_modules_list()
returns jsonb language sql stable security definer set search_path = public as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name_fa) order by sort), '[]'::jsonb) from public.apex_modules where active;
$$;
grant execute on function public.apex_modules_list() to anon, authenticated;

-- ═════════ ۵) واتساپِ خودکارِ والدین (WhatsApp Cloud API ِ خودِ مکتب) ═════════
--  توکن هرگز به برنامه برگردانده نمی‌شود؛ فقط سرویسِ «apex-wa» (با کلیدِ سرور) آن را می‌خواند.
create table if not exists public.apex_wa_config (
    workspace_id    uuid primary key references public.workspaces(id) on delete cascade,
    phone_number_id text,
    token           text,
    template        text,
    lang            text default 'fa',
    enabled         boolean not null default false,
    updated_at      timestamptz not null default now()
);
alter table public.apex_wa_config enable row level security;   -- بدونِ policy: هیچ کاربری مستقیم نمی‌بیند

create or replace function public.apex_wa_config_set(p_ws uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
    if auth.uid() is null or not exists (select 1 from public.workspaces where id = p_ws and owner_id = auth.uid()) then
        return jsonb_build_object('ok', false, 'error', 'owner_only');
    end if;
    insert into public.apex_wa_config (workspace_id, phone_number_id, token, template, lang, enabled, updated_at)
    values (p_ws, nullif(p->>'phone_number_id', ''), nullif(p->>'token', ''), nullif(p->>'template', ''), coalesce(nullif(p->>'lang', ''), 'fa'),
            coalesce((p->>'enabled')::boolean, false), now())
    on conflict (workspace_id) do update set
        phone_number_id = coalesce(nullif(excluded.phone_number_id, ''), apex_wa_config.phone_number_id),
        token = case when p ? 'token' and nullif(p->>'token', '') is not null then excluded.token else apex_wa_config.token end,
        template = case when p ? 'template' then excluded.template else apex_wa_config.template end,
        lang = excluded.lang, enabled = excluded.enabled, updated_at = now();
    return jsonb_build_object('ok', true);
end $$;
grant execute on function public.apex_wa_config_set(uuid, jsonb) to authenticated;

create or replace function public.apex_wa_config_status(p_ws uuid)
returns jsonb language sql stable security definer set search_path = public as $$
    select case when not public.is_member(p_ws) then jsonb_build_object('ok', false)
           else coalesce((select jsonb_build_object('ok', true, 'enabled', c.enabled, 'has_token', c.token is not null,
                                  'phone_number_id', c.phone_number_id, 'template', c.template, 'lang', c.lang)
                            from public.apex_wa_config c where c.workspace_id = p_ws), jsonb_build_object('ok', true, 'enabled', false, 'has_token', false)) end;
$$;
grant execute on function public.apex_wa_config_status(uuid) to authenticated;

-- (2.1.23) فهرستِ کدها برای صفحهٔ مدیریت (apex/admin.html) — با نوعِ برنامه و کدِ اصلی (فقط مدیر)
create or replace function public.apex_admin_licenses(p_search text, p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare s text := '%' || lower(btrim(coalesce(p_search, ''))) || '%';
begin
  perform public._shop_require_admin();
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.sort_at desc nulls last) from (
    select l.code, l.bundle_code, l.business_type, l.active, l.expires_at, l.max_devices, l.plan, l.mode, l.source,
           l.customer_name, l.customer_phone, l.customer_email, l.claimed_at, l.issued_at,
           l.workspace_id is not null as claimed, coalesce(l.issued_at, l.claimed_at) as sort_at
      from public.licenses l
     where btrim(coalesce(p_search, '')) = '' or lower(l.code) like s or lower(coalesce(l.bundle_code,'')) like s
           or lower(coalesce(l.customer_name, '')) like s or coalesce(l.customer_phone, '') like s
           or lower(coalesce(l.customer_email, '')) like s
     order by coalesce(l.issued_at, l.claimed_at) desc nulls last
     limit least(greatest(coalesce(p_limit, 100), 1), 300)) x), '[]'::jsonb);
end $$;
revoke all on function public.apex_admin_licenses(text, integer) from public, anon;
grant execute on function public.apex_admin_licenses(text, integer) to authenticated;
