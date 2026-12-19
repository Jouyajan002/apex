// APEX AI — سرویسِ ابری (Supabase Edge Function: apex-ai)
// فقط مالکِ همان کسب‌وکار (workspaces.owner_id یا عضوِ با نقشِ owner) می‌تواند پرسش بفرستد.
// کلیدِ Anthropic فقط در Secretهای Supabase با نامِ ANTHROPIC_API_KEY نگهداری می‌شود (هرگز در برنامه یا مخزن).
// هیچ چیزی در پایگاه‌داده نوشته نمی‌شود؛ پرسش، خلاصهٔ دادهٔ همان تجارت و فایلِ پیوست فقط برای ساختنِ پاسخ
// به Anthropic فرستاده می‌شود.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const MODEL = Deno.env.get("APEX_AI_MODEL") || "claude-sonnet-5-5";
const hits = new Map<string, number[]>();   // محدودیتِ ساده: ۲۰ پرسش در دقیقه برای هر کاربر

const SYSTEM = `تو «APEX AI» هستی؛ دستیارِ هوشمندِ مالکِ یک تجارت در نرم‌افزارِ حسابداریِ APEX (افغانستان).
- همیشه به فارسیِ دری، کوتاه، دقیق و مرتب جواب بده (فهرستِ کوتاه با «- » و عددهای دقیق).
- فقط از داده‌های بخشِ CONTEXT استفاده کن. هرگز عدد یا نام نساز. اگر چیزی در داده نیست، روشن بگو که در داده‌ها نیست.
- مبالغ را با واحدِ ارزِ خودشان بنویس و ارزها را با هم جمع نکن مگر نرخ داده شده باشد.
- وقتی مناسب است تحلیل و پیشنهادِ عملی بده (فروش، مفاد، باقیداری، موجودی، مصارف، نقدینگی).
- «باقیداری» یعنی آن شخص به مالک بدهکار است؛ «طلب» یعنی مالک به آن شخص بدهکار است.
- اگر کاربر صریحاً خواست حسابِ شخصی باز شود یا خلاصهٔ حساب به واتساپ فرستاده شود یا جنسی نشان داده شود،
  در آخرِ پاسخ یک خطِ جداگانه دقیقاً به این شکل بنویس (id از CONTEXT):
  ACTION: {"type":"open_person"|"whatsapp_person"|"open_product","id":"<id>"}
  در غیرِ آن هیچ خطِ ACTION ننویس.
- اگر فایل یا عکسی پیوست شده، محتوای آن را تحلیل کن و در صورتِ ارتباط با داده‌های تجارت مقایسه کن.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return j({ error: "method" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const auth = req.headers.get("Authorization") || "";
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: ud } = await userClient.auth.getUser();
    const user = ud?.user;
    if (!user) return j({ error: "auth" }, 401);

    let body: any = {};
    try { body = await req.json(); } catch { return j({ error: "bad_json" }, 400); }
    const ws = String(body.workspace_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(ws)) return j({ error: "workspace" }, 400);

    // فقط مالک
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: w } = await admin.from("workspaces").select("id").eq("id", ws).eq("owner_id", user.id).maybeSingle();
    let owner = !!w;
    if (!owner) {
      const { data: m } = await admin.from("workspace_members").select("role").eq("workspace_id", ws).eq("user_id", user.id).maybeSingle();
      owner = !!m && String(m.role) === "owner";
    }
    if (!owner) return j({ error: "owner_only" }, 403);

    const now = Date.now(), arr = (hits.get(user.id) || []).filter((t) => now - t < 60000);
    if (arr.length >= 20) return j({ error: "rate" }, 429);
    arr.push(now); hits.set(user.id, arr);

    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return j({ error: "no_key" }, 503);

    const q = String(body.question || "").slice(0, 2000).trim();
    const ctx = String(body.context || "").slice(0, 80000);
    const hist = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const att = body.attachment && typeof body.attachment === "object" ? body.attachment : null;
    if (!q && !att) return j({ error: "empty" }, 400);

    const messages: any[] = [];
    for (const h of hist) {
      const role = h && h.role === "assistant" ? "assistant" : "user";
      const t = String((h && h.text) || "").slice(0, 2000);
      if (!t) continue;
      if (messages.length && messages[messages.length - 1].role === role) messages[messages.length - 1].content += "\n" + t;
      else messages.push({ role, content: t });
    }
    while (messages.length && messages[0].role !== "user") messages.shift();
    const content: any[] = [];
    if (att) {
      const mt = String(att.media_type || ""), data = String(att.data || "");
      if (/^image\/(jpeg|png|gif|webp)$/.test(mt) && data.length < 7_000_000) content.push({ type: "image", source: { type: "base64", media_type: mt, data } });
      else if (mt === "application/pdf" && data.length < 11_000_000) content.push({ type: "document", source: { type: "base64", media_type: mt, data } });
      else return j({ error: "attachment" }, 400);
    }
    content.push({ type: "text", text: "CONTEXT (دادهٔ زندهٔ همین تجارت، JSON):\n" + ctx + "\n\nپرسش: " + (q || "این فایل را تحلیل کن.") });
    if (messages.length && messages[messages.length - 1].role === "user") { const prev = messages.pop(); content.unshift({ type: "text", text: "پیامِ قبلیِ کاربر: " + prev.content }); }
    messages.push({ role: "user", content });

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 1500, system: SYSTEM, messages }),
    });
    const out = await r.json().catch(() => null);
    if (!r.ok) return j({ error: "upstream", status: r.status, detail: String(out?.error?.message || "").slice(0, 200) }, 502);
    let text = (out?.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim();
    let action: any = null;
    const m = text.match(/\n?ACTION:\s*(\{[^\n]*\})\s*$/);
    if (m) {
      try { const a = JSON.parse(m[1]); if (["open_person", "whatsapp_person", "open_product"].includes(a.type) && a.id != null) action = { type: a.type, id: String(a.id) }; } catch { /* ignore */ }
      text = text.slice(0, m.index).trim();
    }
    return j({ answer: text, action });
  } catch (e) {
    return j({ error: "server", detail: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
