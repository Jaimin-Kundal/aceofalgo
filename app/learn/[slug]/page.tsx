import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { compileMDX } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { getLessonSource, getLessons } from "@/lib/learn";
import { LessonShell } from "@/features/learn/LessonShell";
import { mdxComponents } from "@/features/learn/mdx";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return [...getLessons().map((l) => ({ slug: l.slug })), { slug: "glossary" }];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const lesson = getLessonSource(slug);
  return { title: lesson?.meta.title ?? "Lesson", description: lesson?.meta.summary };
}

export default async function LessonPage({ params }: Params) {
  const { slug } = await params;
  const lesson = getLessonSource(slug);
  if (!lesson) notFound();
  const { content } = await compileMDX({
    source: lesson.body,
    components: mdxComponents,
    options: { mdxOptions: { remarkPlugins: [remarkGfm] } },
  });
  const lessons = getLessons();
  const i = lessons.findIndex((l) => l.slug === slug);
  const glossary = slug === "glossary";
  return (
    <LessonShell
      meta={lesson.meta}
      headings={lesson.headings}
      prev={glossary || i <= 0 ? null : lessons[i - 1]}
      next={glossary ? lessons[0] ?? null : lessons[i + 1] ?? null}
      glossary={glossary}
    >
      {content}
    </LessonShell>
  );
}
