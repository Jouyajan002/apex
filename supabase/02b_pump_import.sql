-- ═══════════════════════════════════════════════════════════════════════════
--  APEX — مرحلهٔ ۵ (ب): واردکردنِ پمپ استیشن در پروژهٔ واحد
--  پروژه: osddigmzfrxiryzerlro (پروژهٔ واحدِ اپیکس) — پس از 01_apex_core.sql
--  ---------------------------------------------------------------------------
--  • همه چیز با همان شناسه‌ها منتقل می‌شود: کاربر، فضای کاری، record_id، کدِ لایسنس.
--  • رمزِ کاربران عوض نمی‌شود (هشِ رمز منتقل می‌شود).
--  • ایمیلی که در هر دو پروژه هست → یک حساب با دو کسب‌وکار؛ رمزِ استور می‌ماند.
--  • اجرای دوباره بی‌خطر است: فقط چیزهای تازه یا تغییرکرده را می‌آورد (برای دورهٔ گذار).
--  • اگر هر ناسازگاری دیده شود (مثلاً کدِ لایسنسِ تکراری)، هیچ چیزی وارد نمی‌شود.
--  • این تابع فقط از SQL Editor قابل اجراست؛ برنامه‌ها به آن دسترسی ندارند.
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.licenses add column if not exists note text;   -- یادداشتِ کدهای پمپ از بین نرود

create or replace function public.apex_import_pump(p jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
    u jsonb; w jsonb; m jsonb; l jsonb; d jsonb; r jsonb; t text;
    v_uid uuid; v_existing uuid; v_owner uuid;
    v_map jsonb := '{}'::jsonb;              -- pump user id → unified user id
    v_report jsonb := jsonb_build_object('users_new', 0, 'users_merged', 0, 'identities', 0,
                                         'workspaces', 0, 'members', 0, 'licenses', 0, 'device_requests', 0);
    v_tables jsonb := '{}'::jsonb;
    v_problems text[] := '{}';
    v_n int; v_src int; v_dst int;
    tbls text[] := array['transactions','products','persons','expenses','cashboxes','cashbox_transactions',
                         'returns','warehouses','warehouse_transfers','meters','meter_readings','services',
                         'currencies','exchange_rates','store_settings'];
begin
    if p->>'format' is distinct from 'apex-pump-export-v1' then
        raise exception 'فایلِ ورودی خروجیِ 02a نیست';
    end if;

    -- ── ۰) بررسی‌های پیش از هر نوشتن ──
    for w in select * from jsonb_array_elements(p->'workspaces') loop
        if exists (select 1 from workspaces x where x.id = (w->>'id')::uuid and x.business_type <> 'pump') then
            v_problems := v_problems || ('فضای کاری ' || (w->>'id') || ' در پروژهٔ واحد با نوعِ دیگری وجود دارد');
        end if;
    end loop;
    for l in select * from jsonb_array_elements(p->'licenses') loop
        if exists (select 1 from licenses x where x.code = upper(btrim(l->>'code'))
                     and (x.business_type <> 'pump' or x.legacy_source is distinct from 'pump_project')) then
            v_problems := v_problems || ('کدِ لایسنسِ ' || (l->>'code') || ' از قبل در پروژهٔ واحد هست');
        end if;
    end loop;
    for u in select * from jsonb_array_elements(p->'users') loop
        if exists (select 1 from auth.users x where x.id = (u->>'id')::uuid
                     and lower(coalesce(x.email, '')) <> lower(coalesce(u->>'email', ''))) then
            v_problems := v_problems || ('شناسهٔ کاربر ' || (u->>'id') || ' در پروژهٔ واحد مالِ ایمیلِ دیگری است');
        end if;
    end loop;
    if array_length(v_problems, 1) > 0 then
        raise exception 'هیچ چیزی وارد نشد. ناسازگاری‌ها: %', array_to_string(v_problems, ' | ');
    end if;

    -- ── ۱) کاربران (با همان هشِ رمز) ──
    for u in select * from jsonb_array_elements(p->'users') loop
        select x.id into v_existing from auth.users x
         where lower(x.email) = lower(u->>'email') limit 1;
        if v_existing is not null then
            v_map := v_map || jsonb_build_object(u->>'id', v_existing);
            if v_existing <> (u->>'id')::uuid then
                v_report := jsonb_set(v_report, '{users_merged}', to_jsonb((v_report->>'users_merged')::int + 1));
            end if;
        else
            insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                                    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                                    confirmation_token, recovery_token, email_change_token_new, email_change)
            values ((u->>'id')::uuid, (u->>'instance_id')::uuid, u->>'aud', u->>'role', u->>'email',
                    u->>'encrypted_password', (u->>'email_confirmed_at')::timestamptz,
                    u->'raw_app_meta_data', u->'raw_user_meta_data',
                    (u->>'created_at')::timestamptz, (u->>'updated_at')::timestamptz, '', '', '', '');
            v_map := v_map || jsonb_build_object(u->>'id', u->>'id');
            v_report := jsonb_set(v_report, '{users_new}', to_jsonb((v_report->>'users_new')::int + 1));
            -- شناسهٔ ورود با ایمیل (فقط برای کاربرِ تازه)
            for d in select * from jsonb_array_elements(p->'identities') loop
                if d->>'user_id' = u->>'id' then
                    insert into auth.identities (id, provider_id, user_id, identity_data, provider, created_at, updated_at)
                    values ((d->>'id')::uuid, d->>'provider_id', (u->>'id')::uuid, d->'identity_data', d->>'provider',
                            (d->>'created_at')::timestamptz, (d->>'updated_at')::timestamptz)
                    on conflict do nothing;
                    v_report := jsonb_set(v_report, '{identities}', to_jsonb((v_report->>'identities')::int + 1));
                end if;
            end loop;
        end if;
    end loop;

    -- ── ۲) فضاهای کاری (نوع: pump) ──
    for w in select * from jsonb_array_elements(p->'workspaces') loop
        v_owner := (v_map->>(w->>'owner_id'))::uuid;
        if v_owner is null then raise exception 'مالکِ فضای کاری % در خروجی نیست', w->>'id'; end if;
        insert into workspaces (id, owner_id, name, created_at, business_type)
        values ((w->>'id')::uuid, v_owner, coalesce(nullif(w->>'name', ''), 'پمپ استیشن من'),
                (w->>'created_at')::timestamptz, 'pump')
        on conflict (id) do update set name = excluded.name
            where workspaces.name is distinct from excluded.name;
        get diagnostics v_n = row_count;
        v_report := jsonb_set(v_report, '{workspaces}', to_jsonb((v_report->>'workspaces')::int + v_n));
    end loop;

    -- ── ۳) اعضا ──
    for m in select * from jsonb_array_elements(p->'workspace_members') loop
        insert into workspace_members (workspace_id, user_id, role, created_at)
        values ((m->>'workspace_id')::uuid, (v_map->>(m->>'user_id'))::uuid,
                case when exists (select 1 from apex_roles where id = m->>'role') then m->>'role' else 'owner' end,
                (m->>'created_at')::timestamptz)
        on conflict (workspace_id, user_id) do nothing;
        get diagnostics v_n = row_count;
        v_report := jsonb_set(v_report, '{members}', to_jsonb((v_report->>'members')::int + v_n));
    end loop;

    -- ── ۴) لایسنس‌ها (همان کد؛ تاریخِ پایان به روزِ کابل) ──
    for l in select * from jsonb_array_elements(p->'licenses') loop
        insert into licenses (code, active, expires_at, workspace_id, claimed_by, claimed_at, created_at,
                              customer_email, note, business_type, legacy_source, source)
        values (upper(btrim(l->>'code')), coalesce((l->>'active')::boolean, true),
                case when nullif(l->>'expires_at', '') is null then null
                     else ((l->>'expires_at')::timestamptz at time zone 'Asia/Kabul')::date end,
                (l->>'used_by_workspace')::uuid,
                (select x.owner_id from workspaces x where x.id = (l->>'used_by_workspace')::uuid),
                (l->>'used_at')::timestamptz, coalesce((l->>'created_at')::timestamptz, now()),
                nullif(l->>'used_by_email', ''), nullif(l->>'note', ''), 'pump', 'pump_project', 'pump_project')
        on conflict (code) do update set
            active = excluded.active, expires_at = excluded.expires_at,
            workspace_id = coalesce(licenses.workspace_id, excluded.workspace_id),
            claimed_by = coalesce(licenses.claimed_by, excluded.claimed_by),
            claimed_at = coalesce(licenses.claimed_at, excluded.claimed_at),
            customer_email = coalesce(licenses.customer_email, excluded.customer_email),
            note = coalesce(excluded.note, licenses.note)
        where licenses.legacy_source = 'pump_project'
          and (licenses.active, licenses.expires_at, licenses.workspace_id, licenses.note)
              is distinct from (excluded.active, excluded.expires_at, coalesce(licenses.workspace_id, excluded.workspace_id), coalesce(excluded.note, licenses.note));
        get diagnostics v_n = row_count;
        v_report := jsonb_set(v_report, '{licenses}', to_jsonb((v_report->>'licenses')::int + v_n));
    end loop;

    -- ── ۵) دستگاه‌های تأییدشدهٔ نسخهٔ وب ──
    for d in select * from jsonb_array_elements(p->'device_requests') loop
        insert into device_requests (device_key, request_code, status, label, created_at, updated_at, approved_at)
        values (d->>'device_key', coalesce(d->>'code', d->>'request_code', '000000'), coalesce(d->>'status', 'pending'),
                d->>'label', (d->>'created_at')::timestamptz, (d->>'updated_at')::timestamptz, (d->>'approved_at')::timestamptz)
        on conflict (device_key) do nothing;
        get diagnostics v_n = row_count;
        v_report := jsonb_set(v_report, '{device_requests}', to_jsonb((v_report->>'device_requests')::int + v_n));
    end loop;

    -- ── ۶) داده‌های همگام‌سازی: همان record_id و همان محتوا ──
    foreach t in array tbls loop
        v_n := 0;
        for r in select * from jsonb_array_elements(coalesce(p->'tables'->t, '[]'::jsonb)) loop
            execute format($q$
                insert into public.%1$I (workspace_id, record_id, data, created_at, deleted_at, device_key)
                values ($1, $2, $3, $4, $5, $6)
                on conflict (workspace_id, record_id) do update
                   set data = excluded.data, deleted_at = excluded.deleted_at, device_key = excluded.device_key
                 where (%1$I.data is distinct from excluded.data
                        or %1$I.deleted_at is distinct from excluded.deleted_at)
                   -- دورهٔ گذار: فقط اگر نسخهٔ پروژهٔ قدیم «تازه‌تر» از نسخهٔ پروژهٔ یکپارچه باشد
                   and coalesce($7, 'infinity'::timestamptz) > %1$I.updated_at$q$, t)
            using (r->>'workspace_id')::uuid, r->>'record_id', coalesce(r->'data', '{}'::jsonb),
                  coalesce((r->>'created_at')::timestamptz, now()), (r->>'deleted_at')::timestamptz, r->>'device_key',
                  (r->>'updated_at')::timestamptz;
            get diagnostics v_dst = row_count;
            v_n := v_n + v_dst;
        end loop;
        v_src := jsonb_array_length(coalesce(p->'tables'->t, '[]'::jsonb));
        execute format('select count(*) from public.%I x where x.workspace_id in (select (e->>''id'')::uuid from jsonb_array_elements($1) e)', t)
            into v_dst using p->'workspaces';
        v_tables := v_tables || jsonb_build_object(t, jsonb_build_object('source', v_src, 'written', v_n, 'now_in_unified', v_dst,
                                                                        'ok', v_dst >= v_src));
        if v_dst < v_src then
            raise exception 'شمارشِ جدولِ % برابر نیست (منبع % / مقصد %) — هیچ چیزی وارد نشد', t, v_src, v_dst;
        end if;
    end loop;

    insert into apex_audit_log (workspace_id, action, detail)
    select (e->>'id')::uuid, 'migration.pump_import', v_report || jsonb_build_object('exported_at', p->>'exported_at')
      from jsonb_array_elements(p->'workspaces') e;

    return jsonb_build_object('ok', true, 'summary', v_report, 'tables', v_tables);
end $$;

revoke all on function public.apex_import_pump(jsonb) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
--  روشِ اجرا (در SQL Editor همین پروژه):
--
--  ۱) آزمایشی (هیچ چیز ثبت نمی‌شود):
--       begin;
--       select public.apex_import_pump($apex$ ...JSONِ خروجیِ 02a اینجا... $apex$::jsonb);
--       rollback;
--
--  ۲) اگر نتیجهٔ آزمایشی ok بود، همان را با commit به‌جای rollback اجرا کنید.
--  ۳) در دورهٔ گذار، هر بار خروجیِ تازهٔ 02a را با همین دستور وارد کنید؛ فقط
--     تغییرات تازه نوشته می‌شوند.
-- ─────────────────────────────────────────────────────────────────────────────
