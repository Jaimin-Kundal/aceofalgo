/**
 * Learn lessons: MDX files in content/learn/ with front matter. Organisers
 * edit the files; this module lists and reads them. Server-side only.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "content", "learn");

export const PARTS = ["Basics", "Thinking in odds", "Game theory", "Learning", "Ship it"] as const;

export type LessonMeta = {
  slug: string;
  title: string;
  part: string;
  order: number;
  minutes: number;
  summary: string;
  draft: boolean;
  demo?: string;
};

export type Heading = { id: string; text: string; level: 2 | 3 };

/** Minimal front matter reader: `key: value` lines between --- fences. */
export function parseFrontMatter(src: string): { data: Record<string, string>; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(src);
  if (!m) return { data: {}, body: src };
  const data: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    data[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  }
  return { data, body: src.slice(m[0].length) };
}

function metaFrom(slug: string, data: Record<string, string>): LessonMeta {
  return {
    slug,
    title: data.title ?? slug,
    part: data.part ?? "Basics",
    order: Number(data.order ?? 99),
    minutes: Number(data.minutes ?? 10),
    summary: data.summary ?? "",
    draft: data.draft !== "false",
    demo: data.demo || undefined,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getLessons(): LessonMeta[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".mdx") && f !== "glossary.mdx")
    .map((f) => {
      const slug = f.replace(/\.mdx$/, "");
      return metaFrom(slug, parseFrontMatter(readFileSync(path.join(DIR, f), "utf8")).data);
    })
    .sort((a, b) => PARTS.indexOf(a.part as (typeof PARTS)[number]) - PARTS.indexOf(b.part as (typeof PARTS)[number]) || a.order - b.order);
}

export function getLessonSource(slug: string): { meta: LessonMeta; body: string; headings: Heading[] } | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  let src: string;
  try {
    src = readFileSync(path.join(DIR, `${slug}.mdx`), "utf8");
  } catch {
    return null;
  }
  const { data, body } = parseFrontMatter(src);
  return { meta: metaFrom(slug, data), body, headings: headingsOf(body) };
}

function headingsOf(body: string): Heading[] {
  const headings: Heading[] = [];
  let inCode = false;
  for (const line of body.split("\n")) {
    if (line.startsWith("```")) inCode = !inCode;
    if (inCode) continue;
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      const text = h[2].replace(/`/g, "").trim();
      headings.push({ id: slugify(text), text, level: h[1].length as 2 | 3 });
    }
  }
  return headings;
}

/** The league's rules: a copy of PROBLEM_STATEMENT.md, kept by scripts/sync-rules.mjs. */
export function getRules(): { meta: LessonMeta; body: string; headings: Heading[] } {
  const body = readFileSync(path.join(DIR, "..", "rules.md"), "utf8").replace(/^# .*\n/, "");
  return { meta: { slug: "rules", title: "Rules", part: "Reference", order: 0, minutes: Math.round(body.split(/\s+/).length / 200), summary: "Everything the league enforces, from the first upload to the champion.", draft: false }, body, headings: headingsOf(body) };
}
