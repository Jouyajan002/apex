# سرورِ ساختگیِ حالت‌دار (PostgREST + Auth) برای آزمونِ دو دستگاه
import json, re, time, itertools
from urllib.parse import urlparse, parse_qs
U = 'https://osddigmzfrxiryzerlro.supabase.co'
class Mock:
    def __init__(self, ws='ws-1', mod='store', name='دکان احمد', email='ahmad@x.com', pw='abc123'):
        self.T = {}; self.ws = ws; self.mod = mod; self.name = name; self.email = email; self.pw = pw
        self.seq = itertools.count(1); self.posts = []; self.log = []
    def now(self):
        t = time.time(); n = next(self.seq)
        return time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime(t)) + '.%06d+00:00' % ((int(t * 1e6) % 1000000 // 1000) * 1000 + n % 1000)
    def rows(self, table): return self.T.setdefault(table, {})
    async def handle(self, route):
        req = route.request; u = urlparse(req.url); p = u.path; q = parse_qs(u.query)
        J = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o, ensure_ascii=False))
        body = None
        try: body = json.loads(req.post_data) if req.post_data else None
        except Exception: body = None
        self.log.append(req.method + ' ' + p)
        if p.startswith('/auth/v1/token') or p.startswith('/auth/v1/signup'):
            e = (body or {}).get('email', self.email)
            if (body or {}).get('password') not in (None, self.pw) and 'grant_type=password' in u.query:
                return await J({'error': 'invalid_grant', 'error_description': 'Invalid login credentials'}, 400)
            return await J({'access_token': 'tok-' + e, 'refresh_token': 'r', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'token_type': 'bearer', 'user': {'id': 'u-owner', 'email': e}})
        if p.startswith('/auth/v1/user'): return await J({'id': 'u-owner', 'email': self.email})
        if p.startswith('/rest/v1/rpc/'):
            fn = p.split('/')[-1]
            if fn == 'apex_my_workspaces': return await J([{'workspace_id': self.ws, 'business_type': self.mod, 'role': 'owner', 'is_owner': True, 'name': self.name, 'permissions': []}])
            if fn == 'apex_bootstrap_workspace': return await J({'ok': True, 'workspace_id': self.ws, 'business_type': self.mod, 'created': False})
            if fn == 'bootstrap_workspace': return await J(self.ws)
            if 'device' in fn: return await J({'ok': True, 'status': 'approved', 'allowed': True})
            if 'license' in fn: return await J({'ok': True, 'active': True, 'valid': True, 'code': 'APEX-X'})
            return await J({'ok': True})
        if p.startswith('/rest/v1/'):
            table = p.split('/')[-1]; R = self.rows(table)
            if req.method == 'GET' or req.method == 'HEAD':
                rs = [r for r in R.values() if r.get('workspace_id') == self.ws]
                if 'updated_at' in q:
                    v = q['updated_at'][0]
                    if v.startswith('gte.'): rs = [r for r in rs if r['updated_at'] >= v[4:]]
                    elif v.startswith('gt.'): rs = [r for r in rs if r['updated_at'] > v[3:]]
                if 'or' in q:
                    m = re.fullmatch(r'\(updated_at\.gt\."([^"]+)",and\(updated_at\.eq\."([^"]+)",record_id\.gt\."([^"]+)"\)\)', q['or'][0])
                    if m:
                        a, _, rid = m.groups(); rs = [r for r in rs if r['updated_at'] > a or (r['updated_at'] == a and r['record_id'] > rid)]
                    else:
                        self.log.append('OR? ' + q['or'][0])
                rs.sort(key=lambda r: (r['updated_at'], r['record_id']))
                if 'limit' in q: rs = rs[:int(q['limit'][0])]
                if 'select' in q:
                    cols = q['select'][0].split(','); rs = [{c: r.get(c) for c in cols} for r in rs]
                return await J(rs)
            if req.method in ('POST', 'PATCH'):
                out = []
                for row in (body if isinstance(body, list) else [body or {}]):
                    key = row.get('record_id') or row.get('id') or str(len(R))
                    old = R.get(key, {})
                    new = dict(old); new.update(row); new['updated_at'] = self.now(); new['revision'] = old.get('revision', 0) + 1
                    new.setdefault('workspace_id', self.ws)
                    R[key] = new; out.append(new)
                    self.posts.append((table, key, json.dumps(row.get('data'), ensure_ascii=False)[:400]))
                if 'select' in q:
                    cols = q['select'][0].split(','); out = [{c: r.get(c) for c in cols} for r in out]
                return await J(out, 201)
            return await J([])
        return await J({})
