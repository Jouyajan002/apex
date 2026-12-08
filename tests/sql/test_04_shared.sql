\set ON_ERROR_STOP 1
create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond,false) then raise exception 'FAIL: %', label; end if; raise notice 'PASS: %', label; end $$;
insert into public.licenses (code) values ('APEX-SHRD-0001');
insert into public.licenses (code, business_type) values ('APEX-STOR-0001', 'store');
select pg_temp.ok((select business_type is null from public.licenses where code='APEX-SHRD-0001'), 'new code is shared by default');
set role anon;
select pg_temp.ok((public.apex_check_license('APEX-SHRD-0001','pump')->>'valid')::boolean, 'shared code valid for pump');
select pg_temp.ok((public.apex_check_license('APEX-SHRD-0001','store')->>'valid')::boolean, 'shared code valid for store');
select pg_temp.ok(public.apex_check_license('APEX-SHRD-0001','pump')->>'business_type' = 'pump', 'shared code reports chosen type');
select pg_temp.ok((public.check_license('APEX-SHRD-0001')->>'valid')::boolean, 'old store app accepts shared code');
select pg_temp.ok(public.apex_check_license('APEX-STOR-0001','pump')->>'error' = 'wrong_type', 'typed store code rejected for pump');
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select set_config('t.dp', (select id::text from public.workspaces where owner_id='00000000-0000-0000-0000-00000000000d' and business_type='pump' limit 1), false);
select pg_temp.ok((public.claim_license('APEX-SHRD-0001', current_setting('t.dp')::uuid)->>'ok')::boolean, 'shared code claimed on pump ws');
reset role;
select pg_temp.ok((select business_type from public.licenses where code='APEX-SHRD-0001')='pump', 'shared code now bound to pump');
set role anon;
select pg_temp.ok(public.apex_check_license('APEX-SHRD-0001','store')->>'error' = 'wrong_type', 'bound code no longer valid for store');
select pg_temp.ok(public.apex_check_license('APEX-SHRD-0001','pump')->>'error' = 'already_used', 'bound code already used');
reset role;
