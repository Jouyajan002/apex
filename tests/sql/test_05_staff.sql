-- آزمونِ 05_apex_staff.sql روی بدل (پس از 01)
alter table auth.users add column if not exists banned_until timestamptz;
do $$
declare o uuid := gen_random_uuid(); ws uuid; r jsonb; u uuid; v uuid := gen_random_uuid(); mgr uuid := gen_random_uuid();
        pw text; ok int := 0; fail int := 0;
  procedure_ok boolean;
begin
  insert into auth.users (id, email, raw_user_meta_data) values (o, 'owner5@x.com', '{"name":"Owner"}');
  perform set_config('request.jwt.claim.sub', o::text, true);
  r := public.apex_bootstrap_workspace('store', 'Test Shop');
  ws := (r->>'workspace_id')::uuid;
  raise notice '%', case when ws is not null then 'PASS ws created' else 'FAIL ws' end;

  r := public.apex_staff_save(ws, 'Ali.K', 'secret1', 'cashier', null, 'p123', 'علی');
  raise notice '% save new: %', case when (r->>'ok')::boolean then 'PASS' else 'FAIL' end, r;
  u := (r->>'user_id')::uuid;
  select encrypted_password into pw from auth.users where id = u and email = 'ali.k@apex-staff.example.com' and email_confirmed_at is not null;
  raise notice '%', case when pw is not null and pw = crypt('secret1', pw) then 'PASS password hashed & verifies' else 'FAIL password' end;
  raise notice '%', case when exists (select 1 from auth.identities where user_id = u and provider = 'email' and provider_id = u::text) then 'PASS identity' else 'FAIL identity' end;
  raise notice '%', case when (select role from public.workspace_members where workspace_id = ws and user_id = u) = 'cashier' then 'PASS membership cashier' else 'FAIL membership' end;
  raise notice '%', case when (select confirmation_token from auth.users where id = u) = '' then 'PASS tokens empty-string' else 'FAIL tokens' end;

  r := public.apex_staff_save(ws, 'ali.k', 'x', 'cashier', null, 'p999', 'dup');
  raise notice '% weak password on existing: %', case when r->>'error' = 'weak_password' then 'PASS' else 'FAIL' end, r;
  r := public.apex_staff_save(ws, 'bad name', 'secret1', 'cashier', null, null, null);
  raise notice '%', case when r->>'error' = 'bad_username' then 'PASS bad username' else 'FAIL bad username' end;
  r := public.apex_staff_save(ws, 'boss', 'secret1', 'owner', null, null, null);
  raise notice '%', case when r->>'error' = 'bad_role' then 'PASS owner role refused' else 'FAIL owner role' end;

  -- as staff
  perform set_config('request.jwt.claim.sub', u::text, true);
  r := public.apex_my_workspaces();
  raise notice '% staff workspaces: %', case when r->0->>'role' = 'cashier' and r->0->>'username' = 'ali.k' and (r->0->'permissions') ? 'sales.create' and not ((r->0->'permissions') ? 'costs.view') then 'PASS' else 'FAIL' end, r->0->'permissions';
  raise notice '%', case when public.apex_has_perm(ws, 'sales.create') and not public.apex_has_perm(ws, 'roles.manage') and public.apex_can_write(ws) then 'PASS staff perms' else 'FAIL staff perms' end;
  r := public.apex_staff_save(ws, 'eve', 'secret1', 'manager', null, null, null);
  raise notice '%', case when r->>'error' = 'forbidden' then 'PASS staff cannot create users' else 'FAIL staff create' end;
  r := public.apex_staff_list(ws);
  raise notice '% list as staff: %', case when (r->>'ok')::boolean and jsonb_array_length(r->'users') = 2 and (r->'users'->0->>'is_owner')::boolean then 'PASS' else 'FAIL' end, r;

  -- owner sets custom perms (view only) + new password + rename
  perform set_config('request.jwt.claim.sub', o::text, true);
  r := public.apex_staff_save(ws, 'ali.k2', 'newpass9', 'cashier', '["inventory.view","bogus"]'::jsonb, 'p123', 'علی');
  raise notice '% rename+perms: %', case when (r->>'ok')::boolean and (r->>'user_id')::uuid = u then 'PASS' else 'FAIL' end, r;
  select encrypted_password into pw from auth.users where id = u;
  raise notice '%', case when pw = crypt('newpass9', pw) and (select email from auth.users where id = u) = 'ali.k2@apex-staff.example.com' then 'PASS password & email updated' else 'FAIL pw/email' end;
  perform set_config('request.jwt.claim.sub', u::text, true);
  raise notice '%', case when not public.apex_can_write(ws) and public.apex_has_perm(ws, 'inventory.view') and not public.apex_has_perm(ws, 'sales.create')
                         and (select perms from public.apex_staff where user_id = u) = '["inventory.view"]'::jsonb then 'PASS custom perms (bogus dropped)' else 'FAIL custom perms' end;

  -- regression: normal members unchanged
  insert into auth.users (id, email) values (mgr, 'mgr5@x.com'), (v, 'view5@x.com');
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, mgr, 'manager'), (ws, v, 'viewer');
  perform set_config('request.jwt.claim.sub', mgr::text, true);
  raise notice '%', case when public.apex_can_write(ws) and public.apex_has_perm(ws, 'settings.manage') and not public.apex_has_perm(ws, 'roles.manage') then 'PASS manager unchanged' else 'FAIL manager' end;
  perform set_config('request.jwt.claim.sub', v::text, true);
  raise notice '%', case when not public.apex_can_write(ws) and public.apex_has_perm(ws, 'costs.view') then 'PASS viewer unchanged' else 'FAIL viewer' end;
  perform set_config('request.jwt.claim.sub', o::text, true);
  raise notice '%', case when public.apex_can_write(ws) and public.apex_has_perm(ws, 'roles.manage') and public.apex_has_perm(ws, 'data.wipe') then 'PASS owner unchanged' else 'FAIL owner' end;
  r := public.apex_staff_save(ws, 'x9', 'secret1', 'cashier', null, null, null);
  r := public.apex_staff_save(ws, 'ali.k2', null, 'manager', null, 'p123', 'علی');
  raise notice '%', case when (r->>'ok')::boolean and (select role from public.workspace_members where user_id = u) = 'manager' then 'PASS role change without password' else 'FAIL role change' end;

  -- other workspace cannot take the same username
  perform set_config('request.jwt.claim.sub', mgr::text, true);
  -- disable
  perform set_config('request.jwt.claim.sub', o::text, true);
  r := public.apex_staff_disable(ws, u);
  raise notice '%', case when (r->>'ok')::boolean and not exists (select 1 from public.workspace_members where user_id = u)
                         and (select banned_until from auth.users where id = u) > now() then 'PASS disable' else 'FAIL disable' end;
  r := public.apex_staff_disable(ws, o);
  raise notice '%', case when r->>'error' = 'owner_fixed' then 'PASS owner cannot be disabled' else 'FAIL owner disable' end;
  r := public.apex_staff_save(ws, 'ali.k2', null, 'cashier', null, 'p123', 'علی');
  raise notice '%', case when (r->>'ok')::boolean and (select banned_until from auth.users where id = u) is null and exists (select 1 from public.workspace_members where user_id = u) then 'PASS re-enable' else 'FAIL re-enable' end;

  -- bootstrap_workspace: staff gets employer ws, never a new one; owner unchanged
  perform set_config('request.jwt.claim.sub', u::text, true);
  raise notice '%', case when public.bootstrap_workspace() = ws and not exists (select 1 from public.workspaces where owner_id = u) then 'PASS staff bootstrap = employer ws' else 'FAIL staff bootstrap' end;
  perform set_config('request.jwt.claim.sub', o::text, true);
  raise notice '%', case when public.bootstrap_workspace() = ws then 'PASS owner bootstrap unchanged' else 'FAIL owner bootstrap' end;
  perform public.apex_staff_disable(ws, u);
  perform set_config('request.jwt.claim.sub', u::text, true);
  begin
    perform public.bootstrap_workspace();
    raise notice 'FAIL disabled staff bootstrap';
  exception when others then
    raise notice '%', case when sqlerrm = 'staff_disabled' and not exists (select 1 from public.workspaces where owner_id = u) then 'PASS disabled staff gets no ws' else 'FAIL disabled: '||sqlerrm end;
  end;
  perform set_config('request.jwt.claim.sub', v::text, true);
  u := public.bootstrap_workspace();
  raise notice '%', case when u is not null and u <> ws and exists (select 1 from public.workspaces where owner_id = v and id = u) then 'PASS normal user bootstrap creates own ws' else 'FAIL normal bootstrap' end;
end $$;
