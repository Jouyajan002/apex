\set ON_ERROR_STOP 1
-- ── seed (as postgres) ──
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a','a@x.com'),
 ('00000000-0000-0000-0000-00000000000b','b@x.com');
insert into public.workspaces (id, owner_id, name) values ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','فروشگاه الف');
insert into public.workspace_members (workspace_id, user_id, role) values ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','owner');
insert into public.licenses (code, workspace_id, claimed_by, claimed_at) values ('APEX-STOR-0001-0001','aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',now());
insert into public.licenses (code) values ('APEX-STOR-0002-0002');
insert into public.products (workspace_id, record_id, data) values ('aaaaaaaa-0000-0000-0000-000000000001','D-X:1','{"name":"قند"}');
