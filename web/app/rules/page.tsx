import type { Metadata } from "next";
import { compileMDX } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { LessonShell } from "@/features/learn/LessonShell";
import { mdxComponents } from "@/features/learn/mdx";
import { getRules } from "@/lib/learn";

export const metadata: Metadata = { title: "Rules", description: "The full rules: the bot, the table, the limits, uploads, the ladder and fair play." };

/** The problem statement, as it stands in the repository. */
export default async function RulesPage() {
  const rules = getRules();
  const { content } = await compileMDX({
    source: rules.body,
    components: mdxComponents,
    options: { mdxOptions: { remarkPlugins: [remarkGfm], format: "md" } },
  });
  return (
    <LessonShell meta={rules.meta} headings={rules.headings} prev={null} next={null} back={{ href: "/start", label: "Get started" }} glossary>
      {content}
    </LessonShell>
  );
}
