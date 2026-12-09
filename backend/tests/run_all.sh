#!/usr/bin/env bash
# Runs every backend test suite, each against its own fresh PocketBase database.
# Usage: PB_BIN=/path/to/pocketbase backend/tests/run_all.sh
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
B="$(dirname "$HERE")"
PB_BIN="${PB_BIN:-pocketbase}"
WORK="$(mktemp -d)"
PORT=8099
export PB_URL="http://127.0.0.1:$PORT" PB_SU_EMAIL="test@local.test" PB_SU_PASSWORD="Test-Pass-123456"
fail=0

KEYS=$(node -e 'const c=require("crypto").createECDH("prime256v1");c.generateKeys();console.log(c.getPublicKey().toString("base64url")+" "+c.getPrivateKey().toString("base64url"))')
set -- $KEYS
PUSH_SHARED_SECRET=testsecret VAPID_PUBLIC_KEY=$1 VAPID_PRIVATE_KEY=$2 node "$B/push/server.mjs" > "$WORK/push.log" 2>&1 &
PUSH_PID=$!

run_suite() {
  local suite=$1 import_mode=${2:-0}
  rm -rf "$WORK/pb_data"
  "$PB_BIN" migrate up --dir="$WORK/pb_data" --migrationsDir="$B/pb_migrations" --hooksDir="$B/pb_hooks" > /dev/null
  "$PB_BIN" superuser upsert "$PB_SU_EMAIL" "$PB_SU_PASSWORD" --dir="$WORK/pb_data" > /dev/null
  GAMEZOO_IMPORT=$import_mode STRIPE_WEBHOOK_SECRET=whsec_test PUSH_SHARED_SECRET=testsecret PUSH_URL=http://127.0.0.1:8787 \
    "$PB_BIN" serve --http="127.0.0.1:$PORT" --dir="$WORK/pb_data" --migrationsDir="$B/pb_migrations" --hooksDir="$B/pb_hooks" > "$WORK/$suite.log" 2>&1 &
  local pid=$!
  for _ in $(seq 1 50); do curl -sf "$PB_URL/api/health" > /dev/null && break; sleep 0.2; done
  echo "== $suite"
  if [[ "$suite" == *.mjs ]]; then
    node --no-warnings --experimental-transform-types --experimental-eventsource "$HERE/$suite" | grep -vE "^PASS"; [[ ${PIPESTATUS[0]} -eq 0 ]] || fail=1
  else
    python3 -I "$HERE/$suite" | grep -vE "^PASS"; [[ ${PIPESTATUS[0]} -eq 0 ]] || fail=1
  fi
  kill $pid; wait $pid 2>/dev/null
}

run_suite e2e_rules.py
run_suite e2e_rpc.py
run_suite e2e_functions.py
run_suite compat_client_test.mjs
run_suite import_test.py 1
echo "== push_crypto_test.mjs"
node "$HERE/push_crypto_test.mjs" | grep -vE "^PASS"; [[ ${PIPESTATUS[0]} -eq 0 ]] || fail=1
kill $PUSH_PID 2>/dev/null
rm -rf "$WORK"
exit $fail
