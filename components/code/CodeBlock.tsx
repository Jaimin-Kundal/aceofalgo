import { highlight } from "@/lib/highlight";
import { CopyButton } from "./CopyButton";
import s from "./code.module.css";

/** Server component: highlighted code with a Copy button. */
export async function CodeBlock({ code, lang = "python", title }: { code: string; lang?: string; title?: string }) {
  const html = await highlight(code, lang);
  return (
    <figure className={s.block}>
      <figcaption className={s.bar}>
        <span className={s.lang}>{title ?? (lang === "python" ? "Python" : lang)}</span>
        <CopyButton text={code.trimEnd()} />
      </figcaption>
      <div className={s.code} dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}
