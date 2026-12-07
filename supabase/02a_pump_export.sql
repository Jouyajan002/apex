-- ═══════════════════════════════════════════════════════════════════════════
--  APEX — مرحلهٔ ۵ (الف): خروجیِ کاملِ پروژهٔ پمپ استیشن
--  پروژه: nixdzurhksbpxyqagemg (پروژهٔ قدیمیِ پمپ استیشن)
--  ---------------------------------------------------------------------------
--  فقط می‌خواند؛ هیچ چیزی در این پروژه تغییر نمی‌کند.
--  خروجی یک خانه (cell) است: یک JSON کامل. آن را کپی کنید و مستقیم در فایلِ
--  02b در پروژهٔ واحد بگذارید.
--  ⚠️ این JSON هشِ رمزِ کاربران و همهٔ داده‌های آن‌ها را دارد. آن را برای هیچ‌کس
--     (از جمله در چت) نفرستید و بعد از کار، از کلیپ‌بورد/فایل‌ها پاک کنید.
-- ═══════════════════════════════════════════════════════════════════════════
select jsonb_build_object(
  'format', 'apex-pump-export-v1',
  'exported_at', now(),
  'users', coalesce((select jsonb_agg(jsonb_build_object(
        'id', u.id, 'instance_id', u.instance_id, 'aud', u.aud, 'role', u.role, 'email', u.email,
        'encrypted_password', u.encrypted_password, 'email_confirmed_at', u.email_confirmed_at,
        'raw_app_meta_data', u.raw_app_meta_data, 'raw_user_meta_data', u.raw_user_meta_data,
        'created_at', u.created_at, 'updated_at', u.updated_at)) from auth.users u), '[]'::jsonb),
  'identities', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.id, 'provider_id', i.provider_id, 'user_id', i.user_id, 'identity_data', i.identity_data,
        'provider', i.provider, 'created_at', i.created_at, 'updated_at', i.updated_at)) from auth.identities i), '[]'::jsonb),
  'workspaces',        coalesce((select jsonb_agg(to_jsonb(w)) from public.workspaces w), '[]'::jsonb),
  'workspace_members', coalesce((select jsonb_agg(to_jsonb(m)) from public.workspace_members m), '[]'::jsonb),
  'licenses',          coalesce((select jsonb_agg(to_jsonb(l)) from public.licenses l), '[]'::jsonb),
  'device_requests',   coalesce((select jsonb_agg(to_jsonb(d)) from public.device_requests d), '[]'::jsonb),
  'tables', jsonb_build_object(
    'transactions',         coalesce((select jsonb_agg(to_jsonb(t)) from public.transactions t), '[]'::jsonb),
    'products',             coalesce((select jsonb_agg(to_jsonb(t)) from public.products t), '[]'::jsonb),
    'persons',              coalesce((select jsonb_agg(to_jsonb(t)) from public.persons t), '[]'::jsonb),
    'expenses',             coalesce((select jsonb_agg(to_jsonb(t)) from public.expenses t), '[]'::jsonb),
    'cashboxes',            coalesce((select jsonb_agg(to_jsonb(t)) from public.cashboxes t), '[]'::jsonb),
    'cashbox_transactions', coalesce((select jsonb_agg(to_jsonb(t)) from public.cashbox_transactions t), '[]'::jsonb),
    'returns',              coalesce((select jsonb_agg(to_jsonb(t)) from public.returns t), '[]'::jsonb),
    'warehouses',           coalesce((select jsonb_agg(to_jsonb(t)) from public.warehouses t), '[]'::jsonb),
    'warehouse_transfers',  coalesce((select jsonb_agg(to_jsonb(t)) from public.warehouse_transfers t), '[]'::jsonb),
    'meters',               coalesce((select jsonb_agg(to_jsonb(t)) from public.meters t), '[]'::jsonb),
    'meter_readings',       coalesce((select jsonb_agg(to_jsonb(t)) from public.meter_readings t), '[]'::jsonb),
    'services',             coalesce((select jsonb_agg(to_jsonb(t)) from public.services t), '[]'::jsonb),
    'currencies',           coalesce((select jsonb_agg(to_jsonb(t)) from public.currencies t), '[]'::jsonb),
    'exchange_rates',       coalesce((select jsonb_agg(to_jsonb(t)) from public.exchange_rates t), '[]'::jsonb),
    'store_settings',       coalesce((select jsonb_agg(to_jsonb(t)) from public.store_settings t), '[]'::jsonb)
  )
)::text as apex_pump_export;
