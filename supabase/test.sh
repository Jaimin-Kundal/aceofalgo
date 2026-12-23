#!/usr/bin/env bash
# Tests schema.sql and the Supabase storage on throwaway containers. Needs Docker; touches no real project.
#   ./supabase/test.sh
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."
ID=aoa-db-test-$$ KEY=only-for-this-test-0123456789012345678901234567 TMP=$(mktemp -d) PROXY=
end() { [ -z "$PROXY" ] || kill "$PROXY" 2>/dev/null || true; docker rm -f "$ID-rest" "$ID-pg" >/dev/null 2>&1 || true; docker network rm "$ID" >/dev/null 2>&1 || true; rm -r "$TMP"; }
trap end EXIT
sql() { docker exec -i "$ID-pg" psql -q -U postgres -v ON_ERROR_STOP=1 "$@"; }

docker network create "$ID" >/dev/null
docker run -d --rm --name "$ID-pg" --network "$ID" --tmpfs /var/lib/postgresql/data -e PGDATA=/var/lib/postgresql/data/db -e POSTGRES_PASSWORD=x "${PG_IMAGE:-postgres:17-alpine}" >/dev/null
for _ in $(seq 100); do docker exec "$ID-pg" pg_isready -h 127.0.0.1 -U postgres -q 2>/dev/null && break; sleep 0.3; done
sql -c "create role anon; create role authenticated; create role service_role bypassrls; create role web login password 'x' noinherit; grant anon, authenticated, service_role to web; grant usage on schema public to anon, authenticated, service_role"
sql < supabase/schema.sql 2>/dev/null
sql < supabase/schema.sql 2>/dev/null       # it must be safe to run again
docker run -d --rm --name "$ID-rest" --network "$ID" -p 127.0.0.1::3000 -e PGRST_DB_URI="postgres://web:x@$ID-pg/postgres" -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$KEY postgrest/postgrest:v13.0.4 >/dev/null
REST=$(docker port "$ID-rest" 3000/tcp | head -1 | sed 's/.*://')
# Supabase serves the same API under /rest/v1.
cat > "$TMP/proxy.mjs" <<'P'
import http from "node:http";
const s = http.createServer((q, r) => {
  const p = http.request({ host: "127.0.0.1", port: process.argv[2], path: q.url.replace("/rest/v1", ""), method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); });
  p.on("error", () => { r.writeHead(502); r.end(); });
  q.pipe(p);
}).listen(0, "127.0.0.1", () => console.log(s.address().port));
P
node "$TMP/proxy.mjs" "$REST" > "$TMP/port" & PROXY=$!
for _ in $(seq 50); do [ -s "$TMP/port" ] && curl -s -o /dev/null "localhost:$REST" && break; sleep 0.3; done
jwt() { node -e 'const c=require("crypto"),b=(x)=>Buffer.from(JSON.stringify(x)).toString("base64url"),h=b({alg:"HS256",typ:"JWT"})+"."+b({role:process.argv[1],exp:4102444800});console.log(h+"."+c.createHmac("sha256",process.argv[2]).update(h).digest("base64url"))' "$1" $KEY; }
cd web
SUPABASE_TEST=1 SUPABASE_URL="http://127.0.0.1:$(cat "$TMP/port")" SUPABASE_SECRET_KEY=$(jwt service_role) ANON=$(jwt anon) npx vitest run tests/supabase.test.ts
