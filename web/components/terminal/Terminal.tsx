import { CopyButton } from "@/components/code/CopyButton";
import s from "./terminal.module.css";

export type TerminalRun = { cmd: string; out?: string[]; /** The line that says it worked. */ ok?: string };

/** Commands with a Copy button each, and what they really print. */
export function Terminal({ title, runs, note }: { title: string; runs: TerminalRun[]; note?: string }) {
  return (
    <figure className={`night ${s.terminal}`}>
      <figcaption className={s.bar}>{title}</figcaption>
      <ol className={s.runs}>
        {runs.map((r) => (
          <li key={r.cmd}>
            <div className={s.cmd}>
              <code>
                <span className={s.prompt} aria-hidden="true">
                  ${" "}
                </span>
                {r.cmd}
              </code>
              <CopyButton text={r.cmd} />
            </div>
            {r.out ? (
              <pre className={s.out} tabIndex={0} role="group" aria-label={`Output of ${r.cmd}`}>
                {r.out.join("\n")}
              </pre>
            ) : null}
            {r.ok ? <p className={s.ok}>{r.ok}</p> : null}
          </li>
        ))}
      </ol>
      {note ? <p className={s.note}>{note}</p> : null}
    </figure>
  );
}
