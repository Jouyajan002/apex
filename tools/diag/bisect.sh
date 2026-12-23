#!/bin/bash
# تشخیص: کدام گزینه/فایلِ درهم‌سازی (obfuscate) پمپ استیشن را در نسخهٔ نصبی می‌شکند
set +e
run_variant () {
  name="$1"; skip="$2"; envs="$3"
  out=/tmp/v_$name; rm -rf $out
  node tools/build-web.js --target native --flavor store --out $out >/dev/null 2>&1
  for d in $out/modules/*/; do
    mkdir -p /tmp/hold_$name; for f in $skip; do [ -f "$d$f" ] && mv "$d$f" /tmp/hold_$name/; done
    env $envs node tools/obfuscate.js "$d" | tail -1
    for f in $skip; do [ -f "/tmp/hold_$name/$f" ] && mv "/tmp/hold_$name/$f" "$d"; done
    node tools/pack-encrypt.js "$d" | tail -1
  done
  (cd $out && python3 -u -m http.server 0 --bind 127.0.0.1 > /tmp/srv_$name.log 2>&1 &) ; sleep 2
  port=$(grep -o 'port [0-9]*' /tmp/srv_$name.log | head -1 | awk '{print $2}')
  echo "=== VARIANT $name (skip: $skip; env: $envs) port $port"
  timeout 240 python3 tools/diag/guestflow2.py http://127.0.0.1:$port/index.html 390 native 2>&1 | grep -E "^(boot|state|errs|NAV)" | cut -c1-400
  timeout 240 python3 tools/diag/devsim.py http://127.0.0.1:$port/ 390 0 2>&1 | grep -E "^(PASS|FAIL|ERRS)" | cut -c1-400
}
run_variant full "" ""
run_variant max0 "" "JOUYA_OBFUSCATE_MAX=0"
run_variant skip_auth "auth-system.js" ""
run_variant skip_demo "demo-mode.js" ""
run_variant skip_ux "jouya-ux-fixes.js" ""
run_variant skip_script "script.js" ""
run_variant skip_ps "pump-station.js" ""
run_variant skip_sync "sync-layer.js auth-cloud.js device-guard.js" ""
run_variant skip_small "apex-lockgate.js capacitor-back.js mobile-fit.js persian-date-utils.js jouya-selftest.js tauri-bridge.js instant-update-fix.js mobile-update-check.js jouya-google-config.js sync-config.js drive-backup.js delivery-list.js currency-system.js database.js" ""
