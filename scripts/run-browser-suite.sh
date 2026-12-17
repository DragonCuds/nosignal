#!/usr/bin/env bash
# Run one test against a fresh database and registration quota.
set -euo pipefail
test_file=${1:?expected browser test file}
export SHOTS_DIR=${SHOTS_DIR:-"$PWD/browser-shots"}
export SHOTS="$SHOTS_DIR/fix3-${PART:-main}"
mkdir -p "$SHOTS_DIR"
export CHANNEL_ACTIVE_KEY_ID=browser
CHANNEL_KEYRING="browser:$(node -p "require('node:crypto').randomBytes(32).toString('base64url')")"
export CHANNEL_KEYRING
case "$test_file" in
  */poll-fallback-e2e.mjs|*/ns09-e2e.mjs|*.test.mjs) exec node "$test_file" ;;
esac

export PORT=${PORT:-3105}
export BASE="https://127.0.0.1:$PORT"
export TRUSTED_ORIGINS="$BASE" WEBAUTHN_RP_ID=127.0.0.1
export NODE_ENV=production TLS_MODE=auto OPEN_REGISTRATION=1
DATA_DIR=$(mktemp -d)
SESSION_SECRET=$(openssl rand -hex 32)
export DATA_DIR SESSION_SECRET
node apps/server/dist/index.js >"$DATA_DIR/server.log" 2>&1 &
server=$!
cleanup() {
  kill "$server" 2>/dev/null || true
  wait "$server" 2>/dev/null || true
  rm -rf "$DATA_DIR"
}
trap cleanup EXIT
for attempt in {1..60}; do
  if curl --silent --fail --insecure "$BASE/api/health" >/dev/null; then
    node "$test_file"
    exit
  fi
  if ! kill -0 "$server" 2>/dev/null; then break; fi
  sleep 0.5
done
cat "$DATA_DIR/server.log" >&2
exit 1
