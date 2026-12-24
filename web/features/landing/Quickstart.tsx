import { LinkButton } from "@/components/ui";
import { Terminal } from "@/components/terminal/Terminal";
import { EVAL, INSTALL, NEW_BOT, VALIDATE } from "@/components/terminal/runs";
import { event } from "@/config/event";
import s from "./landing.module.css";

const STEPS = [
  { title: "Install", text: `${event.rules.language} or newer. The library holds the league’s own game engine.` },
  { title: "Write", text: "The first command writes a bot that already works. Change it and make it yours." },
  { title: "Test", text: "Play full matches against the house bots before anyone sees your bot." },
  { title: "Check", text: "The same check your file gets when you upload it." },
];

/** The way from an empty folder to a bot that can be uploaded, with what the terminal prints. */
export function Quickstart() {
  return (
    <section className={s.quick} aria-labelledby="quick-title">
      <div className={`wrap ${s.quickGrid}`}>
        <div className={s.quickCopy}>
          <h2 id="quick-title" className={s.h2}>
            A working bot in four commands
          </h2>
          <ol className={s.quickSteps}>
            {STEPS.map((x) => (
              <li key={x.title}>
                <h3>{x.title}</h3>
                <p>{x.text}</p>
              </li>
            ))}
          </ol>
          <LinkButton href="/start" arrow>
            Follow the full guide
          </LinkButton>
        </div>
        <Terminal title="my-bot" runs={[INSTALL, NEW_BOT, EVAL, VALIDATE]} note="A real run of the starter bot against five Calling Stations. Cards are random, so your numbers will differ." />
      </div>
    </section>
  );
}
