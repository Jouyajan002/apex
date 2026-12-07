\set ON_ERROR_STOP 1
create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond,false) then raise exception 'FAIL: %', label; end if; raise notice 'PASS: %', label; end $$;
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000c','c@x.com'),
 ('00000000-0000-0000-0000-00000000000d','d@x.com');
set role authenticated;
-- ── کارمندِ تازه (C) که مالک اضافه‌اش کرده: وارد همان فضای مالک می‌شود، فضای تازه ساخته نمی‌شود ──
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.ok((public.apex_add_member('aaaaaaaa-0000-0000-0000-000000000001','c@x.com','cashier')->>'ok')::boolean,'add C as cashier');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.ok(public.apex_bootstrap_workspace('store')->>'workspace_id'='aaaaaaaa-0000-0000-0000-000000000001','member C lands in owner store ws');
select pg_temp.ok(public.apex_bootstrap_workspace('store')->>'role'='cashier','member C role returned');
select pg_temp.ok(not (public.apex_bootstrap_workspace('store')->>'created')::boolean,'member C: nothing created');
select pg_temp.ok((select count(*) from public.workspaces where owner_id='00000000-0000-0000-0000-00000000000c')=0,'C owns no workspace');
-- C در پمپ عضو نیست → فضای پمپِ خودش ساخته می‌شود (کسب‌وکارِ جدا)
select pg_temp.ok((public.apex_bootstrap_workspace('pump')->>'created')::boolean,'C pump -> own new pump ws');
-- ── مالکِ فقط-پمپ (D) با نسخهٔ قدیمیِ استور: هرگز فضای پمپ نمی‌گیرد ──
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select set_config('t.dp', public.apex_bootstrap_workspace('pump')->>'workspace_id', false);
select pg_temp.ok(public.bootstrap_workspace('x') <> current_setting('t.dp')::uuid,'old store bootstrap never returns pump ws');
select pg_temp.ok((select business_type from public.workspaces where id = public.bootstrap_workspace('x'))='store','old store bootstrap -> store ws');
select pg_temp.ok((select count(*) from public.workspaces where owner_id='00000000-0000-0000-0000-00000000000d' and business_type='store')=1,'old bootstrap idempotent (1 store ws)');
reset role;
