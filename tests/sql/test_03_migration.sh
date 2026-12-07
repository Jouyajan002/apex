#!/bin/bash
# انتقالِ پمپ → پروژهٔ مشترک، و دورهٔ گذار (ورودِ دوباره: فقط نسخهٔ تازه‌تر)
set -e
P="psql -h /tmp -p 5499 -U postgres -v ON_ERROR_STOP=1 -q"
S=/home/claude/apex-platform/supabase
ok() { if [ "$1" = "$2" ]; then echo "PASS: $3"; else echo "FAIL: $3 (got '$1' want '$2')"; exit 1; fi; }
$P -d t_pump -f test_03_seed_pump.sql >/dev/null
$P -d t_pump -Atf $S/02a_pump_export.sql > /tmp/apx/export1.json
imp() { { echo "begin;"; echo "select public.apex_import_pump(\$apex\$"; cat "$1"; echo "\$apex\$::jsonb)->>'ok';"; echo "commit;"; } | $P -d t_store -At | grep -v '^BEGIN\|^COMMIT' | tail -1; }
ok "$(imp /tmp/apx/export1.json)" "true" "first import ok"
ok "$($P -d t_store -Atc "select business_type from workspaces where id='bbbbbbbb-0000-0000-0000-000000000001'")" "pump" "pump ws kept id + type"
ok "$($P -d t_store -Atc "select count(*) from products where workspace_id='bbbbbbbb-0000-0000-0000-000000000001'")" "2" "products migrated"
ok "$($P -d t_store -Atc "select count(*) from meters where workspace_id='bbbbbbbb-0000-0000-0000-000000000001'")" "1" "meters migrated"
ok "$($P -d t_store -Atc "select encrypted_password from auth.users where id='11111111-0000-0000-0000-000000000001'")" '$2a$10$hashhashhash' "password hash kept (same login)"
ok "$($P -d t_store -Atc "select business_type||':'||coalesce(workspace_id::text,'') from licenses where code='PUMP-AAAA-0001'")" "pump:bbbbbbbb-0000-0000-0000-000000000001" "activation code kept and bound"
# دستگاهی که به پروژهٔ مشترک رسیده، D-P:1 را ویرایش می‌کند (تازه‌تر)
sleep 1
$P -d t_store -c "update products set data='{\"name\":\"دیزل\",\"v\":2}' where record_id='D-P:1'"
# دستگاهِ قدیمی هنوز روی پروژهٔ قدیم: D-P:2 را ویرایش می‌کند
$P -d t_pump -c "update products set data='{\"name\":\"پطرول\",\"v\":2}' where record_id='D-P:2'"
# ورودِ دوباره با «خروجیِ قدیمیِ ۱» (کهنه) → نسخهٔ تازه‌ترِ مشترک نباید بازنویسی شود
imp /tmp/apx/export1.json >/dev/null
ok "$($P -d t_store -Atc "select data->>'v' from products where record_id='D-P:1'")" "2" "stale re-import does not overwrite newer unified edit"
# خروجیِ تازه از پروژهٔ قدیم → فقط تغییرِ تازه‌تر وارد می‌شود
$P -d t_pump -Atf $S/02a_pump_export.sql > /tmp/apx/export2.json
ok "$(imp /tmp/apx/export2.json)" "true" "second import ok"
ok "$($P -d t_store -Atc "select data->>'v' from products where record_id='D-P:2'")" "2" "newer legacy edit imported"
ok "$($P -d t_store -Atc "select data->>'v' from products where record_id='D-P:1'")" "2" "unified edit still kept"
ok "$($P -d t_store -Atc "select count(*) from workspaces where business_type='store' and id='aaaaaaaa-0000-0000-0000-000000000001'")" "1" "store data untouched"
echo "MIGRATION OK"
