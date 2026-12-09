-- ═══════════════════════════════════════════════════════════════════════════
--  APEX — کاربرانِ کارمند (نام کاربری + رمز + نقش + صلاحیت‌های دستی)
-- ---------------------------------------------------------------------------
--  پس از 01_apex_core.sql یک بار در Supabase › SQL Editor اجرا شود (اجرای دوباره بی‌خطر است).
--  هیچ دادهٔ موجودی حذف یا عوض نمی‌شود؛ فقط این‌ها افزوده می‌شوند:
--    • جدولِ apex_staff (کارمندانی که حسابِ ورود دارند؛ رمز فقط در auth.users و رمزنگاری‌شده است)
--    • ساختن/ویرایش/غیرفعال‌کردنِ حسابِ کارمند فقط توسطِ کسی که صلاحیتِ «roles.manage» دارد (مالک)
--    • صلاحیت‌های دستیِ هر کارمند (اگر تعیین شود جای صلاحیت‌های پیش‌فرضِ نقش را می‌گیرد)
--  ورودِ کارمند: نام کاربری → <نام کاربری>@apex-staff.example.com (دامنهٔ رزروشده؛ هیچ ایمیلی فرستاده نمی‌شود)
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.apex_staff (
    user_id      uuid primary key references auth.users(id) on delete cascade,
    workspace_id uuid not null references public.workspaces(id) on delete cascade,
    username     text not null,
    display_name text,
    person_id    text,
    role         text not null references public.apex_roles(id),
    perms        jsonb,                    -- null = صلاحیت‌های نقش؛ آرایه = صلاحیت‌های دستی
    active       boolean not null default true,
    created_by   uuid,
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now()
);
create unique index if not exists apex_staff_username_uq on public.apex_staff (lower(username));
create index if not exists apex_staff_ws_idx on public.apex_staff (workspace_id);
alter table public.apex_staff enable row level security;   -- دسترسی فقط از راهِ توابعِ زیر

create or replace function public.apex_staff_email(p_username text)
returns text language sql immutable as $$
    select lower(btrim(coalesce(p_username, ''))) || '@apex-staff.example.com';
$$;

-- ─────────── صلاحیت‌های مؤثرِ کاربرِ فعلی در یک فضای کاری ───────────
create or replace function public.apex_eff_perms(p_ws uuid)
returns text[] language sql stable security definer set search_path = public as $$
    select case
             when s.user_id is not null and s.perms is not null and jsonb_typeof(s.perms) = 'array'
               then array(select jsonb_array_elements_text(s.perms))
             else array(select rp.permission_id from public.apex_role_permissions rp where rp.role_id = m.role)
           end
      from public.workspace_members m
      left join public.apex_staff s on s.user_id = m.user_id and s.workspace_id = m.workspace_id and s.active
     where m.workspace_id = p_ws and m.user_id = auth.uid();
$$;

-- همان امضای قبلی؛ حالا صلاحیت‌های دستیِ کارمند را هم در نظر می‌گیرد.
create or replace function public.apex_has_perm(p_ws uuid, p_perm text)
returns boolean language sql stable security definer set search_path = public as $$
    select coalesce(p_perm = any(public.apex_eff_perms(p_ws)), false);
$$;

-- «فقط مشاهده» نمی‌نویسد؛ بقیه مثلِ قبل. (برای اعضای بدونِ صلاحیتِ دستی دقیقاً همان قاعدهٔ قبلی است.)
create or replace function public.apex_can_write(p_ws uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (select 1 from unnest(coalesce(public.apex_eff_perms(p_ws), '{}'::text[])) p
                    where p not in ('inventory.view', 'costs.view', 'persons.view'));
$$;

-- ─────────── ساختن یا ویرایشِ حسابِ کارمند ───────────
create or replace function public.apex_staff_save(p_ws uuid, p_username text, p_password text, p_role text,
                                                  p_perms jsonb default null, p_person_id text default null,
                                                  p_name text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
    v_uname text := lower(btrim(coalesce(p_username, '')));
    v_email text;
    v_user uuid;
    v_owner uuid;
    v_cur record;
    v_cols text[];
    v_sql text;
    v_perms jsonb := null;
begin
    if not public.apex_has_perm(p_ws, 'roles.manage') then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
    if v_uname !~ '^[a-z0-9][a-z0-9._-]{2,31}$' then return jsonb_build_object('ok', false, 'error', 'bad_username'); end if;
    if p_role is null or p_role = 'owner' or not exists (select 1 from public.apex_roles where id = p_role) then
        return jsonb_build_object('ok', false, 'error', 'bad_role');
    end if;
    if p_perms is not null and jsonb_typeof(p_perms) = 'array' then
        select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into v_perms
          from jsonb_array_elements_text(p_perms) x where x in (select id from public.apex_permissions);
    end if;
    v_email := public.apex_staff_email(v_uname);
    select owner_id into v_owner from public.workspaces where id = p_ws;

    -- کارمندِ همین شخص (برای تغییرِ نام کاربری) یا همین نام کاربری
    select * into v_cur from public.apex_staff
     where workspace_id = p_ws and ((p_person_id is not null and person_id = p_person_id) or lower(username) = v_uname)
     order by (lower(username) = v_uname) desc limit 1;
    if exists (select 1 from public.apex_staff where lower(username) = v_uname and (v_cur.user_id is null or user_id <> v_cur.user_id)) then
        return jsonb_build_object('ok', false, 'error', 'username_taken');
    end if;

    if v_cur.user_id is null then
        if p_password is null or length(p_password) < 6 then return jsonb_build_object('ok', false, 'error', 'weak_password'); end if;
        if exists (select 1 from auth.users where lower(email) = v_email) then return jsonb_build_object('ok', false, 'error', 'username_taken'); end if;
        v_user := gen_random_uuid();
        select array_agg(column_name::text) into v_cols from information_schema.columns where table_schema = 'auth' and table_name = 'users';
        v_sql := 'insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at';
        if 'confirmation_token' = any(v_cols) then v_sql := v_sql || ', confirmation_token'; end if;
        if 'recovery_token' = any(v_cols) then v_sql := v_sql || ', recovery_token'; end if;
        if 'email_change_token_new' = any(v_cols) then v_sql := v_sql || ', email_change_token_new'; end if;
        if 'email_change' = any(v_cols) then v_sql := v_sql || ', email_change'; end if;
        if 'email_change_token_current' = any(v_cols) then v_sql := v_sql || ', email_change_token_current'; end if;
        if 'phone_change' = any(v_cols) then v_sql := v_sql || ', phone_change'; end if;
        if 'phone_change_token' = any(v_cols) then v_sql := v_sql || ', phone_change_token'; end if;
        if 'reauthentication_token' = any(v_cols) then v_sql := v_sql || ', reauthentication_token'; end if;
        v_sql := v_sql || ') values ($1, $2, ''authenticated'', ''authenticated'', $3, crypt($4, gen_salt(''bf'')), now(), '
                       || '''{"provider":"email","providers":["email"]}''::jsonb, $5, now(), now()';
        if 'confirmation_token' = any(v_cols) then v_sql := v_sql || ', '''''; end if;
        if 'recovery_token' = any(v_cols) then v_sql := v_sql || ', '''''; end if;
        if 'email_change_token_new' = any(v_cols) then v_sql := v_sql || ', '''''; end if;
        if 'email_change' = any(v_cols) then v_sql := v_sql || ', '''''; end if;
        if 'email_change_token_current' = any(v_cols) then v_sql := v_sql || ', '''''; end if;
        if 'phone_change' = any(v_cols) then v_sql := v_sql || ', '''''; end if;
        if 'phone_change_token' = any(v_cols) then v_sql := v_sql || ', '''''; end if;
        if 'reauthentication_token' = any(v_cols) then v_sql := v_sql || ', '''''; end if;
        v_sql := v_sql || ')';
        execute v_sql using '00000000-0000-0000-0000-000000000000'::uuid, v_user, v_email, p_password,
                            jsonb_build_object('apex_staff', true, 'username', v_uname, 'name', coalesce(p_name, v_uname));
        -- هویتِ ورود با ایمیل (هر دو شکلِ قدیم و جدیدِ جدولِ auth.identities)
        select array_agg(column_name::text) into v_cols from information_schema.columns where table_schema = 'auth' and table_name = 'identities';
        if 'provider_id' = any(v_cols) then
            execute 'insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at) '
                 || 'values (gen_random_uuid(), $1, $2, ''email'', $3, now(), now(), now())'
              using v_user, v_user::text, jsonb_build_object('sub', v_user::text, 'email', v_email, 'email_verified', true);
        else
            execute 'insert into auth.identities (id, user_id, provider, identity_data, last_sign_in_at, created_at, updated_at) '
                 || 'values ($1, $2, ''email'', $3, now(), now(), now())'
              using v_user::text, v_user, jsonb_build_object('sub', v_user::text, 'email', v_email);
        end if;
    else
        v_user := v_cur.user_id;
        if v_user = v_owner then return jsonb_build_object('ok', false, 'error', 'owner_fixed'); end if;
        if p_password is not null and length(p_password) > 0 then
            if length(p_password) < 6 then return jsonb_build_object('ok', false, 'error', 'weak_password'); end if;
            update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = v_user;
        end if;
        if lower(v_cur.username) <> v_uname then
            if exists (select 1 from auth.users where lower(email) = v_email and id <> v_user) then return jsonb_build_object('ok', false, 'error', 'username_taken'); end if;
            update auth.users set email = v_email, updated_at = now() where id = v_user;
            update auth.identities set identity_data = identity_data || jsonb_build_object('email', v_email) where user_id = v_user and provider = 'email';
        end if;
        update auth.users set banned_until = null where id = v_user and banned_until is not null;
    end if;

    insert into public.workspace_members (workspace_id, user_id, role) values (p_ws, v_user, p_role)
        on conflict (workspace_id, user_id) do update set role = excluded.role;
    insert into public.apex_staff (user_id, workspace_id, username, display_name, person_id, role, perms, active, created_by)
        values (v_user, p_ws, v_uname, p_name, p_person_id, p_role, v_perms, true, auth.uid())
        on conflict (user_id) do update set username = excluded.username, display_name = excluded.display_name,
            person_id = coalesce(excluded.person_id, public.apex_staff.person_id), role = excluded.role,
            perms = excluded.perms, active = true, updated_at = now();
    perform public._apex_audit(p_ws, 'staff.saved', jsonb_build_object('user_id', v_user, 'username', v_uname, 'role', p_role, 'custom_perms', v_perms is not null));
    return jsonb_build_object('ok', true, 'user_id', v_user, 'username', v_uname);
end $$;

-- ─────────── غیرفعال‌کردنِ حسابِ کارمند (داده‌هایش می‌ماند؛ فقط دیگر وارد نمی‌شود) ───────────
create or replace function public.apex_staff_disable(p_ws uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
    if not public.apex_has_perm(p_ws, 'roles.manage') then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
    select owner_id into v_owner from public.workspaces where id = p_ws;
    if p_user = v_owner then return jsonb_build_object('ok', false, 'error', 'owner_fixed'); end if;
    update public.apex_staff set active = false, updated_at = now() where user_id = p_user and workspace_id = p_ws;
    if not found then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
    delete from public.workspace_members where workspace_id = p_ws and user_id = p_user;
    update auth.users set banned_until = now() + interval '100 years' where id = p_user;
    perform public._apex_audit(p_ws, 'staff.disabled', jsonb_build_object('user_id', p_user));
    return jsonb_build_object('ok', true);
end $$;

-- ─────────── فهرستِ کاربرانِ این کسب‌وکار (برای «ورودِ کاربر» در پروفایل؛ هر عضو می‌بیند، بدونِ رمز) ───────────
create or replace function public.apex_staff_list(p_ws uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
    if not exists (select 1 from public.workspace_members where workspace_id = p_ws and user_id = auth.uid()) then
        return jsonb_build_object('ok', false, 'error', 'forbidden');
    end if;
    return jsonb_build_object('ok', true, 'users', coalesce((
        select jsonb_agg(x order by (x->>'is_owner')::boolean desc, x->>'name') from (
            select jsonb_build_object('user_id', w.owner_id, 'is_owner', true, 'role', 'owner',
                                      'login', (select u.email from auth.users u where u.id = w.owner_id),
                                      'name', coalesce((select u.raw_user_meta_data->>'name' from auth.users u where u.id = w.owner_id), ''),
                                      'active', true) as x
              from public.workspaces w where w.id = p_ws
            union all
            select jsonb_build_object('user_id', s.user_id, 'is_owner', false, 'role', s.role, 'login', s.username,
                                      'name', coalesce(s.display_name, s.username), 'person_id', s.person_id,
                                      'perms', s.perms, 'active', s.active)
              from public.apex_staff s where s.workspace_id = p_ws and s.active) q), '[]'::jsonb));
end $$;

-- ─────────── فضاهای کاریِ کاربر (همان قبلی + صلاحیت‌های مؤثر و نامِ کاربر) ───────────
create or replace function public.apex_my_workspaces()
returns jsonb language sql stable security definer set search_path = public as $$
    select coalesce(jsonb_agg(x order by x->>'created_at'), '[]'::jsonb) from (
        select jsonb_build_object(
            'workspace_id', w.id, 'name', w.name, 'business_type', w.business_type,
            'is_owner', w.owner_id = auth.uid(), 'role', m.role, 'created_at', w.created_at,
            'permissions', coalesce((select jsonb_agg(p order by p) from unnest(public.apex_eff_perms(w.id)) p), '[]'::jsonb),
            'custom_perms', (st.perms is not null),
            'username', st.username, 'display_name', st.display_name, 'person_id', st.person_id,
            'license', (select jsonb_build_object('active', l.active, 'expires_at', l.expires_at,
                                'expired', (l.expires_at is not null and l.expires_at < current_date),
                                'plan', l.plan, 'mode', l.mode, 'max_devices', l.max_devices,
                                'business_type', l.business_type, 'claimed_at', l.claimed_at)
                          from public.licenses l where l.workspace_id = w.id
                         order by l.active desc, l.expires_at desc nulls first limit 1),
            'server_today', current_date) as x
          from public.workspace_members m
          join public.workspaces w on w.id = m.workspace_id
          left join public.apex_staff st on st.user_id = m.user_id and st.workspace_id = m.workspace_id and st.active
         where m.user_id = auth.uid()) s;
$$;

-- bootstrap_workspace (نسخهٔ قدیمیِ ورودِ استور): برای کارمند هرگز workspaceِ تازه نسازد؛
-- workspaceِ کارفرما را بدهد. برای دیگر کاربران دقیقاً همان رفتارِ 01 است.
create or replace function public.bootstrap_workspace(p_name text default 'فروشگاه من'::text)
returns uuid language plpgsql security definer set search_path = public as $function$
declare
    ws_id uuid;
begin
    if auth.uid() is null then
        raise exception 'unauthenticated';
    end if;

    select s.workspace_id into ws_id from public.apex_staff s
      join public.workspace_members m on m.workspace_id = s.workspace_id and m.user_id = s.user_id
     where s.user_id = auth.uid() and s.active
     limit 1;
    if ws_id is not null then
        return ws_id;
    end if;
    if exists (select 1 from public.apex_staff s where s.user_id = auth.uid()) then
        raise exception 'staff_disabled';
    end if;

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

grant execute on function public.apex_staff_save(uuid, text, text, text, jsonb, text, text) to authenticated;
grant execute on function public.apex_staff_disable(uuid, uuid) to authenticated;
grant execute on function public.apex_staff_list(uuid) to authenticated;
grant execute on function public.apex_eff_perms(uuid) to authenticated;
grant execute on function public.apex_my_workspaces() to authenticated;
revoke execute on function public.apex_staff_save(uuid, text, text, text, jsonb, text, text) from anon;
revoke execute on function public.apex_staff_disable(uuid, uuid) from anon;
revoke execute on function public.apex_staff_list(uuid) from anon;
