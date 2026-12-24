import { PageBand } from "@/components/ui/PageBand";
import { getLessons, PARTS } from "@/lib/learn";
import { CourseMap } from "@/features/learn/CourseMap";
import { LinkButton } from "@/components/ui";
import s from "@/features/learn/learn.module.css";

export const metadata = {
  title: "Learn",
  description: "A free course from the rules of poker to training a reinforcement learning bot, with code you can copy.",
};

export default function LearnPage() {
  const lessons = getLessons();
  const parts = PARTS.map((name) => ({ name, lessons: lessons.filter((l) => l.part === name) })).filter((p) => p.lessons.length);
  const minutes = lessons.reduce((a, l) => a + l.minutes, 0);
  return (
    <div className="wrap">
      <PageBand className={s.mapHead} tone="sky" bot="house-rock">
        <h1 className={s.mapTitle}>Learn</h1>
        <p className={s.lede}>
          From the rules of poker to a bot trained with reinforcement learning. {lessons.length} lessons, about {Math.round(minutes / 6) * 6 / 60} hours of reading, written for a first-year who has never played a hand.
        </p>
        <div className={s.mapActions}>
          <LinkButton href={`/learn/${lessons[0]?.slug}`} variant="primary" arrow>
            Start with lesson 1
          </LinkButton>
          <LinkButton href="/learn/glossary" variant="quiet">
            Glossary
          </LinkButton>
        </div>
      </PageBand>
      <CourseMap parts={parts} />
    </div>
  );
}
