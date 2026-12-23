#!/usr/bin/env bash
# Stops this site's running server, builds the latest version and starts it.
#   ./restart.sh          (port 3000)
#   PORT=4000 ./restart.sh
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/web"
if [ -f ../.env.local ] && [ ! -e .env.local ]; then
  echo "Your settings are in the old place, so sign-in is off. Run this once, then try again:  mv .env.local web/"
fi
export PORT="${PORT:-3000}"

running() { ss -ltnpH "sport = :$PORT" | grep -oP 'pid=\K\d+' | sort -u || true; }

for pid in $(running); do
  if [ "$(readlink "/proc/$pid/cwd")" != "$PWD" ]; then
    echo "Port $PORT is used by another program (process $pid), so nothing was stopped."
    exit 1
  fi
  echo "Stopping the old server (process $pid)"
  kill "$pid"
done
for _ in $(seq 50); do [ -z "$(running)" ] && break; sleep 0.2; done
if [ -n "$(running)" ]; then echo "The old server did not stop. Try again."; exit 1; fi

npm run build
exec npm start
