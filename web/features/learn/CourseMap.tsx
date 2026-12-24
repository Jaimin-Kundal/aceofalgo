"use client";

import Link from "next/link";
import type { LessonMeta } from "@/lib/learn";
import { Icon } from "@/components/icons/Icon";
import { Tag } from "@/components/ui";
import { Cover } from "./figures/Cover";
import { useLearn } from "./progress";
import s from "./learn.module.css";

export function CourseMap({ parts }: { parts: { name: string; lessons: LessonMeta[] }[] }) {
  const { store, ready } = useLearn();
  const total = parts.reduce((a, p) => a + p.lessons.length, 0);
  const done = ready ? parts.flatMap((p) => p.lessons).filter((l) => store.finished.includes(l.slug)).length : 0;
  return (
    <>
      <p className={s.progressLine} aria-live="polite">
        <span className={s.progressTrack} aria-hidden="true">
          <span style={{ transform: `scaleX(${total ? done / total : 0})` }} />
        </span>
        {done} of {total} lessons finished
      </p>
      <ol className={s.parts}>
        {parts.map((part, pi) => (
          <li key={part.name} className={s.part}>
            <h2 className={s.partTitle}>
              {part.name}
              <span className={s.partNo}>
                Part {pi + 1} · {part.lessons.reduce((a, l) => a + l.minutes, 0)} min
              </span>
            </h2>
            <ol className={s.lessonList}>
              {part.lessons.map((l) => {
                const finished = store.finished.includes(l.slug);
                return (
                  <li key={l.slug}>
                    <Link href={`/learn/${l.slug}`} className={s.lessonCard} data-done={finished || undefined}>
                      <span className={s.lessonCover}>
                        <Cover slug={l.slug} />
                      </span>
                      <span className={s.lessonTop}>
                        <span className={s.minutes}>
                          <Icon name="clock" size={14} /> {l.minutes} min
                        </span>
                        {l.draft ? <Tag>Draft</Tag> : null}
                        <span className={s.tick} aria-label={finished ? "Finished" : "Not finished yet"} role="img">
                          {finished ? <Icon name="check" size={16} strokeWidth={2.4} /> : null}
                        </span>
                      </span>
                      <span className={s.lessonTitle}>{l.title}</span>
                      <span className={s.lessonSummary}>{l.summary}</span>
                      {l.demo ? (
                        <span className={s.lessonDemo}>
                          <Icon name="play" size={14} /> {l.demo}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
    </>
  );
}
