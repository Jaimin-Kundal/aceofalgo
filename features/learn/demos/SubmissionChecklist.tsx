"use client";

import { event } from "@/config/event";
import { Icon } from "@/components/icons/Icon";
import { useLearn } from "../progress";
import s from "../learn.module.css";

const R = event.rules;

const ITEMS = [
  { id: "file", text: `The file is called bot.py and is at most ${R.maxFileMb} MB.` },
  { id: "header", text: "It starts with the three comment lines: Team, Members and Bot." },
  { id: "class", text: "It defines a class named Bot with reset, act and on_hand_end." },
  { id: "imports", text: `It imports only ${R.libraries.replace("The standard library", "the standard library")}.` },
  { id: "act", text: `act() answers well inside ${R.actMs} ms on your laptop, even on the river.` },
  { id: "reset", text: `reset() finishes within ${R.resetMs / 1000} s, including loading any weights.` },
  { id: "weights", text: "Trained weights are packed inside the file. Nothing is read from disk or the network." },
  { id: "legal", text: "Every answer is 0 to 4 or (\"raise\", amount), and the bot never crashes on a strange obs." },
  { id: "validate", text: "validate from the starter kit passes." },
  { id: "eval", text: "eval against all five house bots shows the results you expect." },
];

/** The submission checklist, with ticks saved in the browser. */
export function SubmissionChecklist() {
  const { store, toggleCheck } = useLearn();
  const done = ITEMS.filter((i) => store.checklist.includes(i.id)).length;
  return (
    <section className={s.demo} aria-labelledby="check-title">
      <h3 id="check-title" className={s.demoTitle}>
        Submission checklist
      </h3>
      <p className={s.demoMeta} aria-live="polite">
        {done} of {ITEMS.length} done{done === ITEMS.length ? ": ready to submit." : ""} Ticks are saved in this browser.
      </p>
      <ul className={s.checklist}>
        {ITEMS.map((item) => {
          const checked = store.checklist.includes(item.id);
          return (
            <li key={item.id}>
              <label className={s.checkItem} data-checked={checked || undefined}>
                <input type="checkbox" checked={checked} onChange={() => toggleCheck(item.id)} />
                <span className={s.checkBox} aria-hidden="true">
                  <Icon name="check" size={16} strokeWidth={2.4} />
                </span>
                <span>{item.text}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
