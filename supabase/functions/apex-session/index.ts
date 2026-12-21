// APEX — نشستِ جدا برای برنامهٔ دیگرِ همین حساب (Supabase Edge Function: apex-session)
// وقتی کاربرِ واردشده از «برنامه‌های من» به برنامهٔ دیگرش می‌رود، آن برنامه نشستِ مستقلِ خودش را می‌گیرد
// (بی‌آن‌که رمز دوباره پرسیده شود و بی‌آن‌که نشستِ برنامهٔ فعلی تغییر کند). فقط برای خودِ همان کاربر.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return j({ error: "method" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const uc = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: ud, error: ue } = await uc.auth.getUser();
    const user = ud?.user;
    if (ue || !user || !user.email) return j({ error: "auth" }, 401);
    let body: any = {};
    try { body = await req.json(); } catch { body = {}; }
    const target = String(body.module || "");
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    // فقط برنامه‌ای که این کاربر واقعاً در آن عضو است
    if (target) {
      const { data: ws } = await admin.from("workspace_members").select("workspace_id, workspaces!inner(business_type)").eq("user_id", user.id).eq("workspaces.business_type", target).limit(1);
      if (!ws || !ws.length) return j({ error: "no_app" }, 403);
    }
    const { data: link, error: le } = await admin.auth.admin.generateLink({ type: "magiclink", email: user.email });
    const th = (link as any)?.properties?.hashed_token;
    if (le || !th) return j({ error: "link" }, 500);
    const r = await fetch(`${url}/auth/v1/verify`, { method: "POST", headers: { apikey: anon, "Content-Type": "application/json" }, body: JSON.stringify({ type: "magiclink", token_hash: th }) });
    const s = await r.json().catch(() => null);
    if (!r.ok || !s || !s.access_token) return j({ error: "verify" }, 500);
    return j({ ok: true, session: { access_token: s.access_token, refresh_token: s.refresh_token, expires_in: s.expires_in, expires_at: s.expires_at, user: { id: s.user?.id, email: s.user?.email } } });
  } catch (e) {
    return j({ error: "server", detail: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
