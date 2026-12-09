#!/bin/bash
# آزمونِ کاملِ SQL روی بدلِ ساخته‌شده از گزارشِ واقعی (Postgres 16 محلی)
set -e
P="psql -h /tmp -p 5499 -U postgres -v ON_ERROR_STOP=1 -q"
S=/home/claude/apex-platform/supabase
for db in t_store t_pump; do $P -d postgres -c "drop database if exists $db" ; $P -d postgres -c "create database $db"; done
$P -d t_store -f store_replica.sql >/dev/null
$P -d t_pump  -f pump_replica.sql  >/dev/null
$P -d t_store -f test_01.sql >/dev/null
$P -d t_store -f $S/01_apex_core.sql >/dev/null
$P -d t_store -f $S/01_apex_core.sql >/dev/null          # اجرای دوباره = بی‌خطر
$P -d t_store -f $S/03_apex_announcements.sql >/dev/null
$P -d t_store -f $S/03_apex_announcements.sql >/dev/null
$P -d t_store -f test_01_after.sql 2>&1 | grep -c "PASS" | sed 's/^/test_01_after PASS: /'
$P -d t_store -f test_02_new.sql 2>&1 | grep -c "PASS" | sed 's/^/test_02_new PASS: /'
$P -d t_store -f test_04_shared.sql 2>&1 | grep -c "PASS" | sed "s/^/test_04_shared PASS: /"
$P -d t_store -f $S/05_apex_staff.sql >/dev/null
$P -d t_store -f $S/05_apex_staff.sql >/dev/null          # اجرای دوباره = بی‌خطر
$P -d t_store -f test_05_staff.sql 2>&1 | grep -c "PASS" | sed "s/^/test_05_staff PASS (از 27): /"
$P -d t_store -f $S/02b_pump_import.sql >/dev/null
$P -d t_store -f $S/02b_pump_import.sql >/dev/null
echo "SQL OK"
