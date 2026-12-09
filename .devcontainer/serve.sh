#!/usr/bin/env bash
# Serves the production build inside a codespace and keeps it current:
# every minute it checks this branch on GitHub, and when there are new
# commits it pulls them, rebuilds and restarts the site.
set -uo pipefail
cd "$(dirname "$0")/.."

# One copy only, even when several editor tabs attach.
exec 9>/tmp/shopify-serve.lock
if ! flock -n 9; then
  echo "Сайт уже запущен (вкладка Ports → 3000)."
  exit 0
fi

SERVER=""
LOCK_HASH=""

prepare() {
  local hash
  hash=$(sha1sum package-lock.json | cut -d' ' -f1)
  if [ "$hash" != "$(cat node_modules/.lock-hash 2>/dev/null)" ]; then
    npm ci && echo "$hash" > node_modules/.lock-hash
  fi
  npm run setup
  local head
  head=$(git rev-parse HEAD)
  if [ "$head" != "$(cat .next/.built-from 2>/dev/null)" ]; then
    echo "Сборка сайта… (2–4 минуты)"
    npm run build && echo "$head" > .next/.built-from
  fi
}

start() {
  node scripts/dev.mjs start &
  SERVER=$!
  echo "Сайт запускается: вкладка Ports → 3000 → значок глобуса."
}

stop() {
  if [ -n "$SERVER" ] && kill -0 "$SERVER" 2>/dev/null; then
    kill -TERM "$SERVER"
    wait "$SERVER" 2>/dev/null
  fi
  SERVER=""
}

trap 'stop; exit 0' INT TERM

git pull --ff-only --quiet || echo "Обновление с GitHub пропущено."
prepare
start

while sleep 60; do
  if ! kill -0 "$SERVER" 2>/dev/null; then
    echo "Сайт остановился, перезапуск…"
    start
    continue
  fi
  git fetch --quiet || continue
  upstream=$(git rev-parse '@{u}' 2>/dev/null) || continue
  [ "$upstream" = "$(git rev-parse HEAD)" ] && continue
  echo "На GitHub есть изменения — обновляю сайт…"
  if git pull --ff-only --quiet; then
    stop
    prepare
    start
  else
    echo "Не удалось подтянуть изменения автоматически (есть локальные правки?)."
  fi
done
