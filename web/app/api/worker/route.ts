import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { claimJob, failJob, finishCheck, finishMatch, keepJob } from "@/lib/server/jobs";
import { readCheck, readResult } from "@/lib/server/workerInput";
import { versionId } from "@/lib/server/bots";
import { refreshSite } from "@/lib/server/refresh";
import { tryTick } from "@/lib/server/runner";
import { store } from "@/lib/server/store";
import { workerToken } from "@/lib/server/workerToken";
import engine from "@/config/engine.json";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

function allowed(req: NextRequest): boolean {
  const token = workerToken();
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const h = (v: string) => createHash("sha256").update(v).digest();
  return token !== null && timingSafeEqual(h(given), h(token));
}

/**
 * The only door for the match worker (worker/worker.py). It asks for work,
 * fetches players' files and reports results; it never gets database keys.
 */
export async function POST(req: NextRequest) {
  if (!allowed(req)) return reply({ error: "Wrong or missing WORKER_TOKEN" }, 401);
  const body = await req.json().catch(() => null);
  const text = (k: string, max = 80) => (typeof body?.[k] === "string" ? (body[k] as string).slice(0, max) : "");
  const [worker, jobId] = [text("worker", 60), text("job")];
  if (!worker) return reply({ error: "Name the worker" }, 400);

  if (text("engine") !== engine.engine) {
    await store.seeWorker({ id: worker, engine: text("engine"), seenAt: new Date().toISOString(), jobId: null });
    return reply({ error: `This worker has engine ${text("engine")}; the site expects ${engine.engine}. Update the worker.` }, 409);
  }

  switch (body.do) {
    case "claim": {
      // Workers ask every few seconds, which also keeps rounds on time.
      if (await tryTick()) refreshSite();
      const job = await claimJob(worker);
      await store.seeWorker({ id: worker, engine: engine.engine, seenAt: new Date().toISOString(), jobId: job?.id ?? null });
      if (!job) return reply({ job: null });
      if (job.kind === "check") return reply({ job: { id: job.id, kind: "check", version: job.versionId } });
      return reply({ job: { id: job.id, kind: "match", seats: job.plan!.seats.map((s) => (s.house ? { house: s.house } : { version: versionId(s.botId, s.version!) })) } });
    }
    case "alive":
      await store.seeWorker({ id: worker, engine: engine.engine, seenAt: new Date().toISOString(), jobId: jobId || null });
      return reply({ mine: jobId ? await keepJob(jobId, worker) : true });
    case "file": {
      const source = await store.getSource(text("version"));
      return source === null ? reply({ error: "No such file" }, 404) : reply({ source });
    }
    case "checked": {
      const check = readCheck(body.result);
      if (!check) return reply({ error: "Unreadable check result" }, 400);
      const saved = await finishCheck(jobId, worker, check.ok, check.report);
      if (saved) refreshSite();
      return reply({ saved });
    }
    case "played": {
      const result = readResult(body.result);
      if (!result) return reply({ error: "Unreadable match result" }, 400);
      const saved = await finishMatch(jobId, worker, result);
      if (saved && (await tryTick())) refreshSite();
      return reply({ saved });
    }
    case "failed":
      return reply({ saved: await failJob(jobId, worker, text("error", 300) || "Unknown problem") });
    default:
      return reply({ error: "Unknown request" }, 400);
  }
}
