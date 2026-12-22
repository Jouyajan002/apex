-- APEX 2.1.26 — انتقالِ پمپ استیشن به پروژهٔ واحد (انجام شد: ۲ حساب، ۲ فضای کاری، ۲۰۲ کد و همهٔ داده‌ها)
-- روش: سرور به سرور (هشِ رمزها از هیچ دستی نگذشت) با تابعِ موقتِ apex_import_pump_remote و یک کلیدِ یک‌بارهٔ ۳ ساعته؛
--       اول آزمایشیِ بی‌ثبت و سپس اصلی. پس از انتقال، تابعِ موقت و جدولِ کلید حذف شد.
-- تابعِ apex_import_pump (02b) در پروژهٔ واحد نصب ماند (فقط برای مدیر؛ از برنامه‌ها قابلِ صدا زدن نیست).
--
-- کدهای آماده برای برنامه‌های دیگر (همان قالبِ کدهای اپیکس، بی‌تاریخِ پایان، ۳ دستگاه):
do $$ declare t text; i int; begin
  foreach t in array array['education','hospital'] loop
    if (select count(*) from public.licenses where source = 'apex_pool' and business_type = t) < 100 then
      for i in 1..100 loop
        insert into public.licenses (code, active, expires_at, max_devices, source, business_type, issued_at, note)
        values (public._shop_new_license_code(), true, null, 3, 'apex_pool', t, now(), 'کدِ آماده — ' || t);
      end loop;
    end if;
  end loop;
end $$;
