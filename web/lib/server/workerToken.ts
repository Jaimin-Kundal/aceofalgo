import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./fileStore";
import { hosted } from "./origin";
import { usingSupabase } from "./store";

/**
 * The secret the match worker shows. On a single computer one is made the first
 * time and the worker reads the same file; a hosted site needs WORKER_TOKEN.
 */
export function workerToken(): string | null {
  const set = process.env.WORKER_TOKEN;
  if (set) return set.length >= 32 ? set : null;
  if (hosted || usingSupabase) return null;
  const file = path.join(DATA_DIR, "worker-token");
  if (!existsSync(file)) {
    mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
  }
  return readFileSync(file, "utf8").trim();
}
