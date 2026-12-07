-- ═══════════════════════════════════════════════════════════════════════════
--  APEX — مرحلهٔ ۳: اعلان‌های جدا برای هر کسب‌وکار (اختیاری، افزایشی)
--  اجرا: در پروژهٔ مشترک (osddigmzfrxiryzerlro)، پس از 01_apex_core.sql.
--  هیچ ردیفِ موجودی تغییر نمی‌کند. اعلان‌های فعلی (module خالی) برای همه نمایش داده می‌شوند.
-- ═══════════════════════════════════════════════════════════════════════════
begin;

alter table public.announcements add column if not exists module text;

do $$
begin
    if not exists (select 1 from pg_constraint where conname = 'announcements_module_fkey') then
        alter table public.announcements
            add constraint announcements_module_fkey foreign key (module) references public.apex_modules(id);
    end if;
end $$;

comment on column public.announcements.module is
    'خالی = برای همهٔ کسب‌وکارها؛ store یا pump = فقط همان ماژول (برنامهٔ اپیکس فیلتر می‌کند).';

commit;

-- ── نمونهٔ استفاده ──
--   insert into public.announcements (id, title, body, module) values (101, 'عنوان', 'متن', 'pump');
--   شعارِ داشبوردِ پمپ استیشن (اختیاری؛ اگر نباشد متنِ پیش‌فرضِ خودِ برنامه می‌ماند):
--   insert into public.app_config (key, value) values ('pump.dashboard_tagline', '...')
--     on conflict (key) do update set value = excluded.value;
--
--  ⚠ نسخه‌های قدیمیِ استور (پیش از اپیکس) این ستون را نمی‌شناسند و همهٔ اعلان‌ها را
--    نشان می‌دهند؛ تا همهٔ کاربرانِ استور به اپیکس بروز نشده‌اند، اعلانِ «فقط پمپ» نفرستید.
