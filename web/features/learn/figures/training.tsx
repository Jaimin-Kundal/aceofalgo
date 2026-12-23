import { Avatar } from "@/components/avatar/Avatar";
import { event } from "@/config/event";
import { seatInSession } from "@/lib/poker/match";
import { HOUSE_LINEUP } from "@/lib/poker/roster";
import { Arrow, Draw, Figure, Robot, Steps } from "./parts";
import s from "./figures.module.css";

const R = event.rules;
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/* ---------- RL from zero ---------- */

export function RlLoopFigure() {
  return (
    <Figure
      alt="A loop between the bot and the table. The bot sends an action to the table. The table sends back the new state and a reward."
      caption="The whole of reinforcement learning in one loop. In poker the reward is chips won or lost, and it only arrives when the hand ends."
    >
      <Draw h={194} top={46}>
        <Robot x={24} y={52} size={92} seed="house-shark" />
        <text x="70" y="168" textAnchor="middle" className={s.strong}>Agent</text>
        <text x="70" y="186" textAnchor="middle" className={s.soft}>your bot</text>
        <rect x="276" y="62" width="112" height="72" rx="36" className={s.rail} />
        <rect x="282" y="68" width="100" height="60" rx="30" className={s.felt} />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={304 + i * 20} y="86" width="16" height="23" rx="2.5" className={s.blankCard} />
        ))}
        <text x="332" y="168" textAnchor="middle" className={s.strong}>Environment</text>
        <text x="332" y="186" textAnchor="middle" className={s.soft}>the table</text>
        <Arrow from={[132, 74]} to={[262, 74]} />
        <text x="197" y="62" textAnchor="middle" className={s.text}>action</text>
        <Arrow from={[262, 118]} to={[132, 118]} />
        <text x="197" y="140" textAnchor="middle" className={s.text}>state, reward</text>
      </Draw>
    </Figure>
  );
}

const Q_ROW = [
  { name: "Fold", q: -3 },
  { name: "Call", q: 4 },
  { name: "Half pot", q: 6 },
  { name: "Pot", q: 7 },
  { name: "All-in", q: 2 },
];

export function QRowFigure() {
  const best = Math.max(...Q_ROW.map((r) => r.q));
  const zero = 154;
  const unit = 24;
  return (
    <Figure
      alt={`Q-values for a strong hand on the flop, facing a bet: ${Q_ROW.map((r) => `${r.name} ${signed(r.q)}`).join(", ")}. The pot raise is highest, so the bot picks it.`}
      caption="One row of the table: a strong hand on the flop, facing a bet. The bot picks the longest bar."
    >
      <Draw h={188}>
        {Q_ROW.map((r, i) => {
          const y = 10 + i * 35;
          const w = Math.abs(r.q) * unit;
          return (
            <g key={r.name}>
              <text x="4" y={y + 18} className={r.q === best ? s.strong : s.text}>{r.name}</text>
              <rect x={r.q < 0 ? zero - w : zero} y={y} width={w} height="25" rx="4" className={r.q === best ? s.fillAccent : s.fillQuiet} />
              <text x={r.q < 0 ? zero + 8 : zero + w + 8} y={y + 18} className={r.q === best ? s.strong : s.text}>{signed(r.q)}</text>
            </g>
          );
        })}
        <path d={`M${zero} 2V182`} className={s.axis} />
      </Draw>
    </Figure>
  );
}

export function QUpdateFigure() {
  const x = (v: number) => 48 + (v + 6) * 38;
  return (
    <Figure
      alt="A number line. The old guess is 2. What happened was −6. The new guess is 1.2: one tenth of the way from the old guess towards what happened."
      caption="One update with a learning rate of 0.1. The guess moves a tenth of the way, so one unlucky hand can’t wreck it."
    >
      <Draw h={150}>
        <path d={`M20 82H384`} className={s.axis} />
        {[-6, -4, -2, 0, 2].map((v) => (
          <g key={v}>
            <path d={`M${x(v)} 78V86`} className={s.axis} />
            <text x={x(v)} y="106" textAnchor="middle" className={s.soft}>{v < 0 ? `−${-v}` : v}</text>
          </g>
        ))}
        <circle cx={x(-6)} cy="82" r="8" className={s.fillFelt} />
        <text x={x(-6) - 24} y="60" className={s.text}>what happened</text>
        <circle cx={x(2)} cy="82" r="7" className={s.hollow} />
        <text x={x(2)} y="30" textAnchor="middle" className={s.text}>old guess 2</text>
        <path d={`M${x(2)} 38V70`} className={s.dash} />
        <Arrow from={[x(2) - 9, 82]} to={[x(1.2) + 8, 82]} />
        <circle cx={x(1.2)} cy="82" r="8" className={s.fillAccent} />
        <path d={`M${x(1.2)} 94V122`} className={s.dash} />
        <text x={x(1.2)} y="138" textAnchor="middle" className={s.strong}>new guess 1.2</text>
      </Draw>
    </Figure>
  );
}

/* ---------- Deep RL ---------- */

const INPUTS = ["Equity", "Pot", "To call", "Preflop", "Flop", "Turn", "River", "Opponents", "Seats after", "Aggression"];
const OUTPUTS = ["Fold", "Call", "Half pot", "Pot", "All-in"];

export function NetworkFigure() {
  const iy = (i: number) => 40 + i * 25;
  const hy = (i: number) => 52 + i * 29;
  const oy = (i: number) => 68 + i * 42;
  const hidden = Array.from({ length: 8 }, (_, i) => i);
  const lines =
    INPUTS.map((_, i) => hidden.map((h) => `M122 ${iy(i)}L212 ${hy(h)}`).join("")).join("") +
    hidden.map((h) => OUTPUTS.map((_, o) => `M212 ${hy(h)}L298 ${oy(o)}`).join("")).join("");
  return (
    <Figure
      alt={`A small neural network. Ten inputs: ${INPUTS.join(", ")}. One hidden layer of 64 units, eight of them drawn. Five outputs, one Q-value each for ${OUTPUTS.join(", ")}.`}
      caption="Ten numbers in, five Q-values out. Only 8 of the 64 hidden units are drawn; every line is one weight the training adjusts."
    >
      <Draw h={296}>
        <path d={lines} className={s.wires} />
        <text x="104" y="16" textAnchor="end" className={s.strong}>10 inputs</text>
        <text x="212" y="16" textAnchor="middle" className={s.strong}>64 hidden</text>
        <text x="316" y="16" className={s.strong}>5 outputs</text>
        {INPUTS.map((t, i) => (
          <g key={t}>
            <circle cx="122" cy={iy(i)} r="7" className={s.fillFelt} />
            <text x="106" y={iy(i) + 5} textAnchor="end" className={s.text}>{t}</text>
          </g>
        ))}
        {hidden.map((h) => (
          <circle key={h} cx="212" cy={hy(h)} r="8" className={s.unit} />
        ))}
        {OUTPUTS.map((t, o) => (
          <g key={t}>
            <circle cx="298" cy={oy(o)} r="9" className={s.fillAccent} />
            <text x="316" y={oy(o) + 5} className={s.text}>{t}</text>
          </g>
        ))}
      </Draw>
    </Figure>
  );
}

export function CycleFigure() {
  return (
    <Figure
      alt="Three versions of a bot in a circle. A beats B, B beats C, and C beats A, so training against only the newest version never settles."
      caption="Each new version beats the last one, yet nobody is getting better overall. Training against a mix of older versions breaks the circle."
    >
      <Draw h={232}>
        <Robot x={168} y={8} size={64} seed="version-a" />
        <Robot x={300} y={150} size={64} seed="version-b" />
        <Robot x={36} y={150} size={64} seed="version-c" />
        <text x="156" y="46" textAnchor="end" className={s.strong}>A</text>
        <text x="288" y="188" textAnchor="end" className={s.strong}>B</text>
        <text x="112" y="188" className={s.strong}>C</text>
        <Arrow from={[240, 72]} to={[312, 142]} />
        <text x="290" y="100" className={s.text}>beats</text>
        <Arrow from={[268, 206]} to={[128, 206]} />
        <text x="198" y="226" textAnchor="middle" className={s.text}>beats</text>
        <Arrow from={[88, 142]} to={[160, 72]} />
        <text x="110" y="100" textAnchor="end" className={s.text}>beats</text>
      </Draw>
    </Figure>
  );
}

/* ---------- Test like the arena ---------- */

export function ToolsFigure() {
  return (
    <Figure
      alt="Four steps in order. play: read a few hands. eval: measure it over full matches. validate: run the referee’s checks. Then upload it."
      caption="From quick to strict. If any step shows a problem, fix it and start again at play."
    >
      <Steps
        steps={[
          { title: "play", code: true, text: "Read a few hands" },
          { title: "eval", code: true, text: "Measure full matches" },
          { title: "validate", code: true, text: "Run the referee’s checks" },
          { title: "Upload", text: "Join the next round" },
        ]}
      />
    </Figure>
  );
}

export function ClockFigure() {
  const x = (ms: number) => 14 + (ms / 125) * 372;
  const half = R.actMs / 2;
  return (
    <Figure
      alt={`A time line for one decision. Up to ${half} milliseconds is where to aim. From ${half} to ${R.actMs} is legal but risky. After ${R.actMs} milliseconds the answer is late and counts as a strike.`}
      caption="One decision on the clock. The league’s computer may be slower than yours, so leave half the time spare."
    >
      <Draw h={112}>
        <rect x={x(0)} y="40" width={x(half) - x(0) - 2} height="34" rx="4" className={s.fillFelt} />
        <rect x={x(half)} y="40" width={x(R.actMs) - x(half) - 2} height="34" rx="4" className={s.fillQuiet} />
        <rect x={x(R.actMs)} y="40" width={x(125) - x(R.actMs)} height="34" rx="4" className={s.fillLacquer} />
        <text x={(x(0) + x(half)) / 2} y="62" textAnchor="middle" className={s.onFelt}>Aim here</text>
        <text x={(x(half) + x(R.actMs)) / 2} y="62" textAnchor="middle" className={s.text}>Risky</text>
        <text x={(x(R.actMs) + x(125)) / 2} y="62" textAnchor="middle" className={s.onFelt}>Strike</text>
        {[0, half, R.actMs].map((ms) => (
          <text key={ms} x={x(ms)} y="96" textAnchor={ms ? "middle" : "start"} className={s.soft}>{ms} ms</text>
        ))}
        <text x="14" y="26" className={s.strong}>Time your bot takes to answer</text>
      </Draw>
    </Figure>
  );
}

/* ---------- Rules and submission ---------- */

export function RotationFigure() {
  // The Shark is at the table twice, so its second copy gets its own look.
  const bots = HOUSE_LINEUP.map((id, i) => (HOUSE_LINEUP.indexOf(id) === i ? id : `${id}-2`));
  const sessions = Array.from({ length: R.sessionsPerMatch }, (_, i) => i + 1);
  const seats = bots.map((_, i) => i);
  return (
    <Figure
      alt={`A grid of ${R.sessionsPerMatch} sessions by 6 seats. The same six bots play every session, and each one sits one seat further along than in the session before. One bot is outlined: it plays every seat once.`}
      caption="Follow the outlined robot: over a match it plays every seat’s cards once, and so does everyone else."
    >
      <span className={s.grid}>
        <span />
        {seats.map((seat) => (
          <span key={seat} className={s.gridHead}>
            {seat + 1}
          </span>
        ))}
        {sessions.map((n) => (
          <span key={n} className={s.gridRow}>
            <span className={s.gridName}>Session {n}</span>
            {seats.map((seat) => {
              const j = bots.findIndex((_, b) => seatInSession(b, n) === seat);
              return (
                <span key={seat} className={s.gridCell} data-on={j === 0 || undefined}>
                  <Avatar seed={bots[j]} size={40} />
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </Figure>
  );
}

export function RoundFigure() {
  return (
    <Figure
      alt={`One round, in order: every bot in the pool is ready; bots with similar ratings sit at tables of six; each table plays ${R.handsPerMatch} hands; ratings move. A new round starts every ${R.roundMinutes} minutes.`}
      caption={`One round. While the league is running, the next one starts every ${R.roundMinutes} minutes.`}
    >
      <Steps
        steps={[
          { title: "The pool", text: "Every bot that passed its check" },
          { title: "Tables of six", text: "Similar ratings meet" },
          { title: "The match", text: `${R.handsPerMatch} hands, seats rotate` },
          { title: "New ratings", text: "The leaderboard moves" },
        ]}
      />
    </Figure>
  );
}
