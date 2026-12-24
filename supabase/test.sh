#!/usr/bin/env bash
# Tests the migrations and the Supabase storage on throwaway containers. Needs Docker; touches no real project.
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
# Supabase opens everything new in "public" to the public key, so the migrations must close it again.
sql -c "alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant all on sequences to anon, authenticated, service_role; alter default privileges in schema public grant all on functions to anon, authenticated, service_role"

migrate() { for f in "$@"; do sql < "$f" 2>"$TMP/err" || { echo "$f failed:"; cat "$TMP/err"; exit 1; }; done; }
FILES=(supabase/migrations/*.sql)
migrate "${FILES[0]}"
# A league that is already running keeps its data through every later migration.
sql -c "insert into players (id, email, name, bot_name, avatar) values ('p-old', 'old@x', 'Old', 'Old bot', '{}');
  insert into versions (id, player_id, number, status, size, sha256) values ('p-old-v1', 'p-old', 1, 'passed', 3, 's');
  insert into bot_files values ('p-old-v1', 'abc'); update players set active_version = 1 where id = 'p-old'"
migrate "${FILES[@]:1}"
migrate "${FILES[@]}"       # safe to run again
check() { [ "$(sql -Atc "$2")" = "$3" ] || { echo "FAILED: $1. Got: $(sql -Atc "$2")"; exit 1; }; echo "ok  $1"; }
check "a running league keeps its data" "select p.active_version || f.source from players p join versions v on v.player_id = p.id join bot_files f on f.version_id = v.id" "1abc"
check "every table has row level security" "select coalesce(string_agg(relname, ','), 'all') from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity" all
check "the public key can use no table" "select count(*) from pg_class c, unnest(array['anon', 'authenticated']) r, unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p where relnamespace = 'public'::regnamespace and relkind = 'r' and has_table_privilege(r, c.oid, p)" 0
check "the public key can use no sequence" "select count(*) from pg_class c, unnest(array['anon', 'authenticated']) r where relnamespace = 'public'::regnamespace and relkind = 'S' and has_sequence_privilege(r, c.oid, 'usage')" 0
check "the public key can call no function" "select count(*) from pg_proc f, unnest(array['anon', 'authenticated']) r where pronamespace = 'public'::regnamespace and has_function_privilege(r, f.oid, 'execute')" 0
check "every foreign key has an index" "select coalesce(string_agg(conrelid::regclass || '.' || conname, ','), 'all') from pg_constraint k where contype = 'f' and connamespace = 'public'::regnamespace and not exists (select 1 from pg_index i where i.indrelid = k.conrelid and i.indkey[0] = k.conkey[1])" all
sql -c "delete from players"
check "deleting a player removes what is theirs" "select (select count(*) from versions) + (select count(*) from bot_files)" 0
docker run -d --rm --name "$ID-rest" --network "$ID" -p 127.0.0.1::3000 -e PGRST_DB_URI="postgres://web:x@$ID-pg/postgres" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_MAX_ROWS=1000 \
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
