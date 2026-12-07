\set ON_ERROR_STOP 1
create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond,false) then raise exception 'FAIL: %', label; end if; raise notice 'PASS: %', label; end $$;
-- pump codes migrated later look like this
insert into public.licenses (code, business_type, legacy_source) values ('PUMP-CODE-0001', 'pump', 'pump_project');

-- existing rows got store
select pg_temp.ok((select business_type from workspaces where id='aaaaaaaa-0000-0000-0000-000000000001')='store','existing workspace -> store');
select pg_temp.ok((select count(*) from licenses where business_type='store')=2,'existing licenses -> store');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
-- OLD client behaviour unchanged
select pg_temp.ok(public.bootstrap_workspace('x')='aaaaaaaa-0000-0000-0000-000000000001','old bootstrap returns store ws');
select pg_temp.ok((public.check_license('APEX-STOR-0002-0002')->>'valid')::boolean,'old check_license store code valid');
select pg_temp.ok(public.check_license('PUMP-CODE-0001')->>'error'='wrong_type','old check_license rejects pump code');
select pg_temp.ok((public.license_status('aaaaaaaa-0000-0000-0000-000000000001')->>'active')::boolean,'old license_status works');
update public.products set data='{"name":"قند سفید"}' where record_id='D-X:1';
select pg_temp.ok((select data->>'name' from products where record_id='D-X:1')='قند سفید','owner can still write products');
insert into public.products (workspace_id, record_id, data) values ('aaaaaaaa-0000-0000-0000-000000000001','D-X:2','{}') on conflict (workspace_id, record_id) do update set data=excluded.data;
select pg_temp.ok((select count(*) from products)=2,'old upsert path works');
-- meters denied on a store workspace
do $$ begin
  insert into public.meters (workspace_id, record_id, data) values ('aaaaaaaa-0000-0000-0000-000000000001','m1','{}');
  raise exception 'FAIL: meters allowed on store ws';
exception when insufficient_privilege then raise notice 'PASS: meters blocked on store ws'; end $$;
-- type cannot be changed by client
do $$ begin
  update public.workspaces set business_type='pump' where id='aaaaaaaa-0000-0000-0000-000000000001';
  raise exception 'FAIL: type changed';
exception when insufficient_privilege then raise notice 'PASS: business_type locked'; end $$;

-- NEW: pump workspace for the same user
select pg_temp.ok((public.apex_bootstrap_workspace('pump')->>'created')::boolean,'apex_bootstrap_workspace creates pump ws');
select pg_temp.ok(not (public.apex_bootstrap_workspace('pump')->>'created')::boolean,'apex_bootstrap_workspace idempotent');
select pg_temp.ok(public.bootstrap_workspace('x')='aaaaaaaa-0000-0000-0000-000000000001','old bootstrap still returns STORE after pump ws exists');
select set_config('t.pws', (select (public.apex_bootstrap_workspace('pump')->>'workspace_id')), false);
insert into public.meters (workspace_id, record_id, data) values (current_setting('t.pws')::uuid,'m1','{"name":"میتر ۱"}');
select pg_temp.ok((select count(*) from meters)=1,'meters allowed on pump ws');
select pg_temp.ok(public.claim_license('APEX-STOR-0002-0002', current_setting('t.pws')::uuid)->>'error'='wrong_type','store code rejected on pump ws');
select pg_temp.ok(public.apex_check_license('PUMP-CODE-0001','store')->>'error'='wrong_type','apex_check_license type check');
select pg_temp.ok((public.apex_check_license('PUMP-CODE-0001','pump')->>'valid')::boolean,'apex_check_license pump ok');
select pg_temp.ok((public.apex_claim_license('PUMP-CODE-0001', current_setting('t.pws')::uuid)->>'ok')::boolean,'apex_claim_license pump ok');
select pg_temp.ok(jsonb_array_length(public.apex_my_workspaces())=2,'apex_my_workspaces lists 2');
select pg_temp.ok((select count(*) from jsonb_array_elements(public.apex_my_workspaces()) e where e->'license'->>'business_type'='pump')=1,'pump license visible');

-- roles: add B as cashier in store ws
select pg_temp.ok((public.apex_add_member('aaaaaaaa-0000-0000-0000-000000000001','B@x.com','cashier')->>'ok')::boolean,'add member B cashier');
select pg_temp.ok(public.apex_add_member('aaaaaaaa-0000-0000-0000-000000000001','nobody@x.com','cashier')->>'error'='user_not_found','unknown email rejected');
select pg_temp.ok(public.apex_set_member_role('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','viewer')->>'error'='owner_fixed','owner role fixed');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.ok((select count(*) from products)=2,'B (cashier) reads store data');
select pg_temp.ok((select count(*) from meters)=0,'B cannot see pump ws data');
insert into public.products (workspace_id, record_id, data) values ('aaaaaaaa-0000-0000-0000-000000000001','D-B:1','{}');
select pg_temp.ok(true,'cashier can write');
select pg_temp.ok(public.apex_add_member('aaaaaaaa-0000-0000-0000-000000000001','a@x.com','viewer')->>'error'='forbidden','cashier cannot manage roles');
select pg_temp.ok(public.bootstrap_workspace('x') <> 'aaaaaaaa-0000-0000-0000-000000000001','member B old bootstrap creates own ws (unchanged old behaviour)');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.ok((public.apex_set_member_role('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','viewer')->>'ok')::boolean,'owner sets B viewer');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  insert into public.products (workspace_id, record_id, data) values ('aaaaaaaa-0000-0000-0000-000000000001','D-B:2','{}');
  raise exception 'FAIL: viewer wrote';
exception when insufficient_privilege then raise notice 'PASS: viewer cannot write'; end $$;
select pg_temp.ok((select count(*) from products where workspace_id='aaaaaaaa-0000-0000-0000-000000000001')=3,'viewer still reads');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.ok(jsonb_array_length(public.apex_audit_list('aaaaaaaa-0000-0000-0000-000000000001')->'items')>=2,'audit log records member changes');
select pg_temp.ok((public.apex_log('aaaaaaaa-0000-0000-0000-000000000001','client.role_switch','{"to":"cashier"}')->>'ok')::boolean,'client log ok');
select pg_temp.ok(public.apex_log('aaaaaaaa-0000-0000-0000-000000000001','drop table','{}')->>'error'='bad_action','client log rejects bad action');
reset role;
-- bundles
insert into public.apex_bundles (module, platform, version, version_code, url, sha256, signature) values
 ('core','all','1.0.0',100,'u','h','s'),('core','all','1.0.1',101,'u','h','s'),('pump','all','1.0.8',108,'u','h','s'),('store','all','1.8.0',180,'u','h','s');
set role anon;
select pg_temp.ok(jsonb_array_length(public.apex_bundle_manifest('pump','android',999,'dev1'))=2,'manifest: core+pump only');
select pg_temp.ok((select (e->>'version_code')::int from jsonb_array_elements(public.apex_bundle_manifest('pump','android',999,'dev1')) e where e->>'module'='core')=101,'manifest: latest core');
reset role;
