\set ON_ERROR_STOP 1
insert into auth.users (id, email, encrypted_password, aud, role) values
 ('11111111-0000-0000-0000-000000000001','pumpowner@x.com','$2a$10$hashhashhash','authenticated','authenticated');
insert into public.workspaces (id, name, owner_id) values ('bbbbbbbb-0000-0000-0000-000000000001','پمپ یک','11111111-0000-0000-0000-000000000001');
insert into public.workspace_members (workspace_id, user_id, role) values ('bbbbbbbb-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000001','owner');
insert into public.licenses (code, used_by_workspace, used_by_email, used_at, expires_at) values ('PUMP-AAAA-0001','bbbbbbbb-0000-0000-0000-000000000001','pumpowner@x.com',now(), now() + interval '300 days');
insert into public.products (workspace_id, record_id, data) values
 ('bbbbbbbb-0000-0000-0000-000000000001','D-P:1','{"name":"دیزل","v":1}'),
 ('bbbbbbbb-0000-0000-0000-000000000001','D-P:2','{"name":"پطرول","v":1}');
insert into public.meters (workspace_id, record_id, data) values ('bbbbbbbb-0000-0000-0000-000000000001','D-P:m1','{"name":"میتر ۱"}');
