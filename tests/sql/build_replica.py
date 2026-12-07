"""Build a faithful local replica of a Supabase project's public schema from the APEX report CSV."""
import csv, re, sys
src, out = sys.argv[1], sys.argv[2]
rows = list(csv.DictReader(open(src, encoding='utf-8')))
by = {}
for r in rows: by.setdefault(r['k'], []).append(r)
L = []
L.append("""
-- ── Supabase-like scaffolding ──
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";
create schema if not exists extensions;
create or replace function extensions.gen_random_bytes(int) returns bytea language sql as 'select public.gen_random_bytes($1)';
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key default gen_random_uuid(), instance_id uuid, aud text, role text,
  email text, encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
  created_at timestamptz default now(), updated_at timestamptz default now(), last_sign_in_at timestamptz,
  confirmation_token text default '', recovery_token text default '', email_change_token_new text default '', email_change text default '');
create table if not exists auth.identities (id uuid primary key default gen_random_uuid(), provider_id text not null, user_id uuid not null references auth.users(id) on delete cascade,
  identity_data jsonb not null, provider text not null, last_sign_in_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now(),
  unique (provider_id, provider));
create or replace function auth.uid() returns uuid language sql stable as
  $f$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $f$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, public boolean);
do $$ begin if not exists (select 1 from pg_publication where pubname='supabase_realtime') then create publication supabase_realtime; end if; end $$;
grant usage on schema public to anon, authenticated;
""")
# sequences + tables
cols = {}
for r in by.get('C_COL', []):
    cols.setdefault(r['o'], []).append(r['d'])
seqs = set()
for t, cs in cols.items():
    defs = []
    for d in sorted(cs):
        m = re.match(r"(\d+) (\S+) (\S+) null=(YES|NO) def=(.*)$", d, re.S)
        _, name, typ, nul, dflt = m.groups()
        sm = re.search(r"nextval\('([^']+)'", dflt)
        if sm: seqs.add(sm.group(1))
        defs.append('  "%s" %s%s%s' % (name, typ, '' if nul == 'YES' else ' not null', (' default ' + dflt) if dflt else ''))
    L.append('create table public."%s" (\n%s\n);' % (t, ',\n'.join(defs)))
L = L[:1] + ['create sequence if not exists public.%s;' % s for s in sorted(seqs)] + L[1:]
# constraints: pk/unique/check first, then FKs
cons = by.get('D_CON', [])
for r in [c for c in cons if 'FOREIGN KEY' not in c['d']] + [c for c in cons if 'FOREIGN KEY' in c['d']]:
    name, defn = r['d'].split(' ', 1)
    defn = re.sub(r'REFERENCES (?!auth\.)(\w+)\(', r'REFERENCES public.\1(', defn)
    L.append('alter table public."%s" add constraint "%s" %s;' % (r['o'], name, defn))
connames = {r['d'].split(' ', 1)[0] for r in cons}
for r in by.get('E_IDX', []):
    m = re.match(r'CREATE (UNIQUE )?INDEX (\S+) ', r['d'])
    if m and m.group(2) not in connames: L.append(r['d'] + ';')
for r in by.get('F_RLS', []):
    if 'rls=true' in r['d']: L.append('alter table public."%s" enable row level security;' % r['o'])
# functions: emit all, then a retry block (sql-language bodies are validated at create time)
funcs = [r['d'] for r in by.get('K_FUNC', [])]
L.append('set check_function_bodies = off;')
for f in funcs: L.append(f.rstrip() + ';')
L.append('set check_function_bodies = on;')
# policies
for r in by.get('G_POL', []):
    sch, tab = r['o'].split('.', 1)
    if sch != 'public': continue
    parts = [p.strip() for p in r['d'].split(' | ')]
    name, cmd, perm = parts[0], parts[1], parts[2]
    roles = parts[3][len('roles={'):-1]
    using = parts[4][len('using='):]
    check = parts[5][len('check='):] if len(parts) > 5 else ''
    s = 'create policy "%s" on public."%s" as %s for %s to %s' % (name, tab, perm, cmd, roles)
    if using: s += ' using (%s)' % using
    if check: s += ' with check (%s)' % check
    L.append(s + ';')
for r in by.get('H_TRG', []):
    if r['o'].startswith('public.'): L.append(r['d'] + ';')
for r in by.get('M_TGRANT', []):
    g, privs = r['d'].split(':', 1)
    L.append('grant %s on public."%s" to %s;' % (privs, r['o'], g))
L.append('revoke execute on all functions in schema public from public;')
for r in by.get('L_FGRANT', []):
    g = r['d'].split(':')[0]
    if g.upper() == 'PUBLIC': g = 'public'
    L.append("do $$ declare f record; begin for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace='public'::regnamespace and p.proname='%s' loop execute format('grant execute on function %%s to %s', f.sig); end loop; end $$;" % (r['o'], g))
for r in by.get('N_PUB', []):
    if r['o'].startswith('public.'): L.append('alter publication supabase_realtime add table %s;' % r['o'])
open(out, 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('tables', len(cols), 'funcs', len(funcs), 'policies', len(by.get('G_POL', [])))
