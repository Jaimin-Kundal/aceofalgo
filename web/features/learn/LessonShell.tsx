"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Heading, LessonMeta } from "@/lib/learn";
import { Button, LinkButton, Tag } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { useLearn } from "./progress";
import s from "./learn.module.css";

type Props = {
  meta: LessonMeta;
  headings: Heading[];
  prev: LessonMeta | null;
  next: LessonMeta | null;
  children: React.ReactNode;
  /** A reference page: not part of the course, so never ticked off. */
  glossary?: boolean;
  back?: { href: string; label: string };
};

/** Lesson layout: sticky contents with the current heading, a reading-progress bar, prev and next. */
export function LessonShell({ meta, headings, prev, next, children, glossary, back = { href: "/learn", label: "All lessons" } }: Props) {
  const [active, setActive] = useState(headings[0]?.id ?? "");
  const bar = useRef<HTMLSpanElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const { store, ready, markFinished } = useLearn();
  const finished = store.finished.includes(meta.slug);

  // Reading progress: transform only.
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      const p = el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Highlight the heading currently being read.
  useEffect(() => {
    const els = headings.map((h) => document.getElementById(h.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [headings]);

  // Reaching the end of the lesson ticks it off.
  useEffect(() => {
    if (glossary || !ready || finished || !end.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && markFinished(meta.slug), { threshold: 1 });
    io.observe(end.current);
    return () => io.disconnect();
  }, [glossary, ready, finished, markFinished, meta.slug]);

  const toc = headings.filter((h) => h.level === 2);

  return (
    <div className={s.lessonPage}>
      <span className={s.readBar} aria-hidden="true">
        <span ref={bar} />
      </span>
      <div className={`wrap ${s.lessonGrid}`}>
        <aside className={s.toc} aria-label="On this page">
          <Link href={back.href} className={s.back}>
            <Icon name="prev" size={16} /> {back.label}
          </Link>
          {toc.length ? (
            <nav aria-label="Contents">
              <p className={s.tocTitle}>Contents</p>
              <ol>
                {toc.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} aria-current={active === h.id ? "location" : undefined}>
                      {h.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
        </aside>

        <article className={s.article}>
          <header className={s.lessonHead}>
            <p className={s.lessonMeta}>
              {glossary ? "Reference" : meta.part} · {meta.minutes} min read
              {meta.draft ? <Tag>Draft: under review by the organisers</Tag> : null}
              {finished ? (
                <span className={s.finishedTag}>
                  <Icon name="check" size={14} strokeWidth={2.4} /> Finished
                </span>
              ) : null}
            </p>
            <h1 className={s.lessonH1}>{meta.title}</h1>
            {meta.summary ? <p className={s.lede}>{meta.summary}</p> : null}
          </header>

          {toc.length ? (
            <nav className={s.chips} aria-label="Contents">
              {toc.map((h) => (
                <a key={h.id} href={`#${h.id}`} aria-current={active === h.id ? "location" : undefined}>
                  {h.text}
                </a>
              ))}
            </nav>
          ) : null}

          <div className={s.prose}>{children}</div>

          <div ref={end} className={s.lessonEnd}>
            {!glossary ? (
              finished ? (
                <Button size="sm" variant="quiet" icon="reset" onClick={() => markFinished(meta.slug, false)}>
                  Mark as not finished
                </Button>
              ) : (
                <Button size="sm" icon="check" onClick={() => markFinished(meta.slug)}>
                  Mark as finished
                </Button>
              )
            ) : null}
          </div>

          <nav className={s.pager} aria-label="Lessons">
            {prev ? (
              <Link href={`/learn/${prev.slug}`} className={s.pagerLink}>
                <span>Previous</span>
                <strong>{prev.title}</strong>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={`/learn/${next.slug}`} className={`${s.pagerLink} ${s.pagerNext}`}>
                <span>Next</span>
                <strong>{next.title}</strong>
              </Link>
            ) : (
              <LinkButton href="/arena" variant="primary" arrow>
                Watch bots play
              </LinkButton>
            )}
          </nav>
        </article>
      </div>
    </div>
  );
}
