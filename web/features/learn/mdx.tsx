import Link from "next/link";
import { isValidElement, type ReactNode } from "react";
import { CodeBlock } from "@/components/code/CodeBlock";
import { slugify } from "@/lib/learn";
import { HandRankQuiz } from "./demos/HandRankQuiz";
import { EquityDemo } from "./demos/EquityDemo";
import { CfrDemo } from "./demos/CfrDemo";
import { SubmissionChecklist } from "./demos/SubmissionChecklist";
import { RulesFromConfig } from "./RulesFromConfig";
import * as pokerFigures from "./figures/poker";
import * as trainingFigures from "./figures/training";
import { GetLibrary } from "@/features/start/GetLibrary";
import { event } from "@/config/event";
import s from "./learn.module.css";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function Pre({ children }: { children?: ReactNode }) {
  if (isValidElement<{ className?: string; children?: ReactNode }>(children)) {
    const lang = /language-(\w+)/.exec(children.props.className ?? "")?.[1] ?? "text";
    return <CodeBlock code={textOf(children.props.children)} lang={lang} />;
  }
  return <pre>{children}</pre>;
}

/** A glossary term: links to its entry on the glossary page. */
function Term({ id, children }: { id?: string; children?: ReactNode }) {
  const target = id ?? slugify(textOf(children));
  return (
    <Link href={`/learn/glossary#${target}`} className={s.term}>
      {children}
    </Link>
  );
}

const R = event.rules;
const RULE_TEXT: Record<string, string> = {
  name: event.name,
  act: `${R.actMs} ms`,
  reset: `${R.resetMs / 1000} s`,
  file: `${R.maxFileMb} MB`,
  stack: String(R.startingStack),
  stackBlinds: String(R.startingStack / R.bigBlind),
  bigBlind: String(R.bigBlind),
  deals: String(R.dealsPerMatch),
  sessions: String(R.sessionsPerMatch),
  hands: String(R.handsPerMatch),
  round: `${R.roundMinutes} minutes`,
  strikes: `${R.strikePercent}%`,
  strikeAfter: String(R.strikeAfter),
  upload: `${R.uploadMinutes} minutes`,
};

/** A league rule's value inside lesson text, read from config/event.ts. */
function Rule({ id }: { id: string }) {
  if (!(id in RULE_TEXT)) throw new Error(`Unknown <Rule id="${id}">`);
  return <>{RULE_TEXT[id]}</>;
}

function Callout({ children, title }: { children?: ReactNode; title?: string }) {
  return (
    <aside className={s.callout}>
      {title ? <strong>{title}</strong> : null}
      {children}
    </aside>
  );
}

/** A small worked example, set apart from the text. */
function Example({ children, title = "Example" }: { children?: ReactNode; title?: string }) {
  return (
    <aside className={s.example}>
      <strong>{title}</strong>
      {children}
    </aside>
  );
}

export const mdxComponents = {
  h2: ({ children }: { children?: ReactNode }) => (
    <h2 id={slugify(textOf(children))} className={s.h2}>
      {children}
    </h2>
  ),
  h3: ({ children }: { children?: ReactNode }) => (
    <h3 id={slugify(textOf(children))} className={s.h3}>
      {children}
    </h3>
  ),
  pre: Pre,
  a: ({ href = "", children }: { href?: string; children?: ReactNode }) =>
    href.startsWith("/") || href.startsWith("#") ? (
      <Link href={href}>{children}</Link>
    ) : (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ),
  table: ({ children }: { children?: ReactNode }) => (
    <div className={s.tableScroll} data-lenis-prevent>
      <table>{children}</table>
    </div>
  ),
  Term,
  Rule,
  Callout,
  Example,
  HandRankQuiz,
  EquityDemo,
  CfrDemo,
  SubmissionChecklist,
  RulesFromConfig,
  GetLibrary,
  ...pokerFigures,
  ...trainingFigures,
};
