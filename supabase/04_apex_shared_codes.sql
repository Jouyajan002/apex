-- ═══════════════════════════════════════════════════════════════════════════
--  APEX — مرحلهٔ ۴ (اختیاری): مشترک کردنِ کدهای فعال‌سازیِ «مصرف‌نشدهٔ» فعلی
-- ---------------------------------------------------------------------------
--  پس از 01_apex_core.sql، هر کدِ تازه‌ای که می‌سازید (بدونِ تعیینِ نوع) «مشترک» است: برای
--  فروشگاه، پمپ استیشن و هر ماژولِ بعدی معتبر است و هنگامِ فعال‌سازی به همان نوع بسته می‌شود.
--  کدهایی که از قبل ساخته شده‌اند ولی هنوز مصرف نشده‌اند، نوعِ قبلیِ خود را دارند. اگر
--  می‌خواهید آن‌ها هم مشترک شوند، این فایل را اجرا کنید.
--
--  ‑ به کدهای مصرف‌شده (بسته به یک فضای کاری) دست نمی‌زند.
--  ‑ قابلِ اجرای دوباره است.
--  ‑ اول بخشِ «پیش‌نمایش» را جدا اجرا کنید و تعداد را ببینید.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── پیش‌نمایش (هیچ چیزی تغییر نمی‌کند) ──
select business_type, count(*) as unused_codes
  from public.licenses
 where workspace_id is null and business_type is not null
 group by business_type order by 1;

-- ── اعمال ──
begin;
update public.licenses
   set business_type = null
 where workspace_id is null
   and business_type is not null;
commit;

-- ── ساختنِ کدِ تازه ──
--   مشترک (پیشنهادی):   insert into public.licenses (code) values ('APEX-XXXX-XXXX-XXXX');
--   فقط برای یک نوع:     insert into public.licenses (code, business_type) values ('APEX-XXXX-XXXX-XXXX', 'pump');
