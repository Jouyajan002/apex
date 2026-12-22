// APEX — ارسالِ خودکارِ پیامِ واتساپ به والدین (Supabase Edge Function: apex-wa)
// از WhatsApp Cloud APIِ خودِ مکتب استفاده می‌کند (شناسهٔ شماره و توکن را مالک در «تنظیمات» ثبت کرده و فقط
// همین سرویس با کلیدِ سرور آن را می‌خواند؛ توکن هرگز به برنامه برنمی‌گردد). فقط عضوِ همان مکتب می‌تواند بفرستد.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const digits = (s: string) => String(s || "").replace(/[^\d]/g, "");
function intl(p: string) {          // 07xxxxxxxx → 937xxxxxxxx (افغانستان)
  let d = digits(p);
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("07")) d = "93" + d.slice(1);
  if (d.length === 9 && d.startsWith("7")) d = "93" + d;
  return d;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return j({ error: "method" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const uc = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: ud } = await uc.auth.getUser();
    const user = ud?.user;
    if (!user) return j({ error: "auth" }, 401);
    let body: any = {};
    try { body = await req.json(); } catch { return j({ error: "bad_json" }, 400); }
    const ws = String(body.workspace_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(ws)) return j({ error: "workspace" }, 400);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: mem } = await admin.from("workspace_members").select("role").eq("workspace_id", ws).eq("user_id", user.id).maybeSingle();
    if (!mem) return j({ error: "not_member" }, 403);
    const { data: cfg } = await admin.from("apex_wa_config").select("*").eq("workspace_id", ws).maybeSingle();
    if (!cfg || !cfg.enabled || !cfg.token || !cfg.phone_number_id) return j({ error: "not_configured" }, 409);
    if (body.test) return j({ ok: true, configured: true });

    const msgs = Array.isArray(body.messages) ? body.messages.slice(0, 50) : [];
    const out: any[] = [];
    for (const m of msgs) {
      const to = intl(m.to);
      if (to.length < 10) { out.push({ id: m.id, ok: false, error: "bad_number" }); continue; }
      const payload: any = { messaging_product: "whatsapp", to };
      if (cfg.template) {
        const params = (Array.isArray(m.params) ? m.params : []).slice(0, 8).map((t: unknown) => ({ type: "text", text: String(t ?? "").replace(/[\n\r\t]+/g, " ").replace(/ {4,}/g, " ").trim().slice(0, 1000) }));
        payload.type = "template";
        payload.template = { name: cfg.template, language: { code: cfg.lang || "fa" }, components: params.length ? [{ type: "body", parameters: params }] : [] };
      } else {
        payload.type = "text";
        payload.text = { body: String(m.text || "").slice(0, 3000) };
      }
      try {
        const r = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(cfg.phone_number_id)}/messages`, {
          method: "POST", headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" }, body: JSON.stringify(payload),
        });
        const jr = await r.json().catch(() => null);
        out.push(r.ok ? { id: m.id, ok: true } : { id: m.id, ok: false, error: String(jr?.error?.message || r.status).slice(0, 160) });
      } catch (e) { out.push({ id: m.id, ok: false, error: "network" }); }
    }
    return j({ ok: true, results: out });
  } catch (e) {
    return j({ error: "server", detail: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
