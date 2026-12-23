import { Card } from "@/components/cards/Card";
import { ChipStack } from "@/components/table/Chips";
import { cardSpoken } from "@/lib/poker/cards";
import { BET, blend, DRAW, flushOuts, HAND_RANKS, houseHabits, RAISES, sampleDeals, SEVEN } from "./data";
import { Cards, Draw, Figure, Robot, Steps } from "./parts";
import s from "./figures.module.css";

const pct = (x: number) => `${Math.round(x * 100)}%`;
const spoken = (cards: string[]) => cards.map(cardSpoken).join(", ");

/* ---------- Poker in 10 minutes ---------- */

export function StreetsFigure() {
  const unused = [...SEVEN.hole, ...SEVEN.board].filter((c) => !SEVEN.best.includes(c));
  const [flop, turn, river] = [SEVEN.board.slice(0, 3), SEVEN.board.slice(3, 4), SEVEN.board.slice(4)];
  return (
    <Figure
      felt
      alt={`Your two cards are ${spoken(SEVEN.hole)}. The flop is ${spoken(flop)}, the turn ${spoken(turn)}, the river ${spoken(river)}. The best five are ${spoken(SEVEN.best)}.`}
      caption="Seven cards to choose from. The five spades make a flush, so the two faded cards don’t count."
    >
      <span className={s.group}>
        <span className={s.label}>Your two cards</span>
        <Cards cards={SEVEN.hole} dim={unused} />
      </span>
      <span className={s.row}>
        {[["Flop", flop], ["Turn", turn], ["River", river]].map(([name, cards]) => (
          <span key={name as string} className={s.group}>
            <span className={s.label}>{name}</span>
            <Cards cards={cards as string[]} dim={unused} />
          </span>
        ))}
      </span>
    </Figure>
  );
}

/** The ranking table, dealt out in real cards. Kickers are faded. */
export function HandRanks() {
  return (
    <ol className={s.ranks}>
      {HAND_RANKS.map((r) => (
        <li key={r.name}>
          <span>
            <strong>{r.name}</strong>
            <span className={s.means}>{r.means}</span>
          </span>
          <span className={s.cards} role="img" aria-label={`For example ${spoken(r.cards)}`}>
            {r.cards.map((c, i) => (
              <Card key={c} card={c} decorative className={i < r.made ? undefined : s.dim} />
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}

const SEATS: { at: [number, number]; note: [number, number]; lines: string[] }[] = [
  { at: [200, 292], note: [200, 240], lines: ["Button", "last after the flop"] },
  { at: [54, 218], note: [86, 204], lines: ["Small blind", "puts in 1"] },
  { at: [54, 116], note: [86, 122], lines: ["Big blind", "puts in 2"] },
  { at: [200, 42], note: [200, 82], lines: ["First to act", "before the flop"] },
  { at: [346, 116], note: [0, 0], lines: [] },
  { at: [346, 218], note: [0, 0], lines: [] },
];

export function SeatsFigure() {
  return (
    <Figure
      alt="Six seats around a table, numbered clockwise. Seat 1 has the dealer button and acts last after the flop. Seat 2 is the small blind and puts in 1. Seat 3 is the big blind and puts in 2. Seat 4 is first to act before the flop."
      caption="The seats in the example hand further down. After every hand the button, the blinds and everyone’s position move one seat clockwise."
    >
      <Draw h={318} top={16}>
        <rect x="42" y="36" width="316" height="262" rx="122" className={s.rail} />
        <rect x="51" y="45" width="298" height="244" rx="113" className={s.felt} />
        <path d="M282 140C296 158 296 178 282 196" className={s.feltArrow} />
        <path d="M-8 -5L0 0L-8 5" transform="translate(282 196) rotate(128)" className={s.feltArrow} />
        {SEATS.map(({ at, note, lines }, i) => (
          <g key={i}>
            <circle cx={at[0]} cy={at[1]} r="22" className={s.seat} />
            <text x={at[0]} y={at[1] + 7} textAnchor="middle" className={s.seatNo}>
              {i + 1}
            </text>
            {lines.map((l, k) => (
              <text key={l} x={note[0]} y={note[1] + k * 17} textAnchor={note[0] === 200 ? "middle" : "start"} className={k ? s.onFeltSoft : s.onFelt}>
                {l}
              </text>
            ))}
          </g>
        ))}
        <circle cx="238" cy="280" r="11" className={s.dealer} />
        <text x="238" y="285" textAnchor="middle" className={s.dealerD}>
          D
        </text>
      </Draw>
    </Figure>
  );
}

export function SidePotFigure() {
  const base = 196;
  const bots = [
    { name: "Ada", chips: 40, x: 24 },
    { name: "Bo", chips: 100, x: 92 },
    { name: "Cy", chips: 100, x: 160 },
  ];
  const y = (chips: number) => base - chips * 1.5;
  return (
    <Figure
      alt="Ada is all-in for 40 chips. Bo and Cy each put in 100. The first 40 from each player make a main pot of 120 that all three can win. The 60 extra from Bo and from Cy make a side pot of 120 that only Bo or Cy can win."
      caption="Ada could only match 40 chips from each player, so 120 is the most Ada can win."
    >
      <Draw h={222} top={38}>
        {bots.map((b) => (
          <g key={b.name}>
            {b.chips > 40 ? <rect x={b.x} y={y(b.chips)} width="52" height={90 - 2} rx="4" className={s.fillAccent} /> : null}
            <rect x={b.x} y={y(40)} width="52" height="60" rx="4" className={s.fillFelt} />
            <text x={b.x + 26} y={base + 20} textAnchor="middle" className={s.text}>
              {b.name} {b.chips}
            </text>
          </g>
        ))}
        <path d={`M16 ${y(40) - 1}H392`} className={s.dash} />
        <text x="232" y="78" className={s.strong}>Side pot: 120</text>
        <text x="232" y="97" className={s.soft}>Bo or Cy can win it</text>
        <text x="232" y="162" className={s.strong}>Main pot: 120</text>
        <text x="232" y="181" className={s.soft}>all three can win it</text>
      </Draw>
    </Figure>
  );
}

/* ---------- Your first bot ---------- */

export function BotLoopFigure() {
  return (
    <Figure
      alt="reset runs once at the start of a session. Then, for each of 100 hands, act runs every time it is your turn and on_hand_end runs when the hand is over. After 100 hands the process stops and everything on self is gone."
      caption="One session. The next one starts again at reset, with nothing remembered."
    >
      <span className={s.loop}>
        <Steps steps={[{ title: "reset", code: true, text: "Once, at the start" }]} />
        <span className={s.repeat}>
          <span className={s.repeatLabel}>Repeats for 100 hands</span>
          <Steps
            steps={[
              { title: "act", code: true, text: "Every time it is your turn" },
              { title: "on_hand_end", code: true, text: "When the hand is over" },
            ]}
          />
        </span>
      </span>
    </Figure>
  );
}

export function ObsFigure() {
  return (
    <Figure
      felt
      alt="What the bot sees on the flop: hole_cards are the ace of spades and king of diamonds; board is the queen of hearts, seven of clubs and two of diamonds; pot is 24; to_call is 8."
      caption="One decision, with the names your code uses for each thing on the table."
    >
      <span className={s.row}>
        <span className={s.group}>
          <code>obs.board</code>
          <Cards cards={["Qh", "7c", "2d"]} />
        </span>
        <span className={s.group}>
          <code>obs.pot</code>
          <ChipStack amount={24} className={s.chips} />
        </span>
      </span>
      <span className={s.row}>
        <span className={s.group}>
          <code>obs.hole_cards</code>
          <Cards cards={["As", "Kd"]} />
        </span>
        <span className={s.group}>
          <code>obs.to_call</code>
          <ChipStack amount={8} className={s.chips} />
        </span>
      </span>
    </Figure>
  );
}

export function RaiseSizesFigure() {
  const most = Math.max(...RAISES.map((r) => r.total));
  return (
    <Figure
      alt={`Total bets when the pot was 10 and the player before you bet 5. ${RAISES.map((r) => `${r.name}: call 5 plus ${r.raise} more is ${r.total}.`).join(" ")}`}
      caption="The same three raises, drawn to scale. Every raise starts by paying the call."
    >
      <span className={s.key}>
        <span><i className={s.swFelt} /> the call</span>
        <span><i className={s.swAccent} /> the raise on top</span>
      </span>
      <span className={s.bars}>
        {RAISES.map((r) => (
          <span key={r.name} className={s.bar}>
            <span className={s.barName}>
              {r.name} <code>{r.code}</code>
            </span>
            <span className={s.track}>
              <span className={s.barFelt} style={{ width: `${(BET / most) * 84}%` }} />
              <span className={s.barAccent} style={{ width: `${(r.raise / most) * 84}%` }} />
              <b>{r.total}</b>
            </span>
          </span>
        ))}
      </span>
    </Figure>
  );
}

/* ---------- Odds and Monte Carlo ---------- */

export function OutsFigure() {
  const outs = flushOuts();
  return (
    <Figure
      felt
      alt={`You hold ${spoken(DRAW.hole)}. The flop is ${spoken(DRAW.board)}. The ${outs.length} cards that complete the flush are ${spoken(outs)}.`}
      caption={`There are 13 hearts and you can see 4 of them, so ${outs.length} are left: your outs.`}
    >
      <span className={s.row}>
        <span className={s.group}>
          <span className={s.label}>You</span>
          <Cards cards={DRAW.hole} />
        </span>
        <span className={s.group}>
          <span className={s.label}>Flop</span>
          <Cards cards={DRAW.board} />
        </span>
      </span>
      <span className={s.group}>
        <span className={s.label}>{outs.length} cards that give you the flush</span>
        <span className={s.small}>
          <Cards cards={outs} />
        </span>
      </span>
    </Figure>
  );
}

export function PotOddsFigure() {
  const rows = [
    { name: "The price", note: "10 of the 50 chips in the pot after you call", v: 0.2, cls: s.barFelt },
    { name: "Your chance", note: "about 36 wins in every 100 tries", v: 0.36, cls: s.barAccent },
  ];
  return (
    <Figure alt="Two bars on the same scale. The price of the call is 20%. Your chance of winning is 36%, which is longer, so you call." caption="Your chance is longer than the price, so calling makes chips over time.">
      <span className={s.bars}>
        {rows.map((r) => (
          <span key={r.name} className={s.bar}>
            <span className={s.barName}>
              {r.name} <span>{r.note}</span>
            </span>
            <span className={s.track} data-full>
              <span className={r.cls} style={{ width: `${r.v * 100}%` }} />
              <b>{pct(r.v)}</b>
            </span>
          </span>
        ))}
      </span>
    </Figure>
  );
}

export function DealsFigure() {
  const all = sampleDeals(400);
  const share = (n: number) => all.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const shapes = [{ n: 10, side: 4 }, { n: 100, side: 10 }, { n: 400, side: 20 }];
  return (
    <Figure
      alt={`The same flush draw dealt out against one unknown hand. After 10 deals the estimate is ${pct(share(10))}, after 100 deals ${pct(share(100))}, after 400 deals ${pct(share(400))}.`}
      caption="Real deals of A♥ 10♥ on K♥ 7♥ 2♣ against one unknown hand. Ten deals make it look unbeatable; hundreds tell the truth. It wins more than 36% because a pair or a high card can win too."
    >
      <span className={s.key}>
        <span><i className={s.swAccent} /> you win or split</span>
        <span><i className={s.swEmpty} /> you lose</span>
      </span>
      <span className={s.deals}>
        {shapes.map(({ n, side }) => {
          const step = 100 / side;
          const r = step * 0.36;
          const dot = (i: number) => `M${((i % side) + 0.5) * step - r} ${(Math.floor(i / side) + 0.5) * step}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
          const pick = (win: boolean) => all.slice(0, n).flatMap((v, i) => (v > 0 === win ? [dot(i)] : [])).join("");
          return (
            <span key={n} className={s.dealBox}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <path d={pick(true)} className={s.fillAccent} />
                <path d={pick(false)} className={s.dotLoss} />
              </svg>
              <b>{pct(share(n))}</b>
              <span>{n} deals</span>
            </span>
          );
        })}
      </span>
    </Figure>
  );
}

/* ---------- Reading opponents ---------- */

export function PlayerMapFigure() {
  const bots = houseHabits();
  const [x0, x1, y0, y1] = [52, 348, 236, 64];
  return (
    <Figure
      alt={`The five house bots by how many hands they play and how often they raise instead of calling. ${bots.map((b) => `${b.name} plays ${pct(b.loose)} of hands and raises ${pct(b.aggressive)} of the time.`).join(" ")}`}
      caption="The house bots, counted over 600 real hands at one table. Your two counters put every opponent somewhere on this map."
    >
      <Draw h={318}>
        <rect x="20" y="14" width="360" height="272" rx="10" className={s.plot} />
        <path d="M200 14V286M20 150H380" className={s.dash} />
        <text x="30" y="34" className={s.soft}>Tight, raises</text>
        <text x="370" y="34" textAnchor="end" className={s.soft}>Loose, raises</text>
        <text x="30" y="276" className={s.soft}>Tight, calls</text>
        <text x="370" y="276" textAnchor="end" className={s.soft}>Loose, calls</text>
        {bots.map((b) => {
          const x = x0 + b.loose * (x1 - x0);
          const y = y0 + b.aggressive * (y1 - y0);
          const left = b.loose > 0.5;
          return (
            <g key={b.id}>
              <Robot x={x - 17} y={y - 17} size={34} seed={b.id} />
              <text x={left ? x - 24 : x + 24} y={y + 5} textAnchor={left ? "end" : "start"} className={s.strong}>
                {b.name}
              </text>
            </g>
          );
        })}
        <text x="200" y="309" textAnchor="middle" className={s.text}>Plays few hands → plays most hands</text>
      </Draw>
    </Figure>
  );
}

export function BlendFigure() {
  const real = 0.75;
  const x = (n: number) => 46 + n * 1.56;
  const y = (v: number) => 190 - (v - 0.3) * 320;
  const line = Array.from({ length: 101 }, (_, i) => `${x(i * 2)} ${y(blend(i * 2, real)).toFixed(1)}`).join("L");
  const marks = [0, 10, 50, 200];
  return (
    <Figure
      alt={`An opponent that really raises 75% of the time. The blended guess starts at 40% and is ${marks.slice(1).map((n) => `${pct(blend(n, real))} after ${n} actions`).join(", ")}.`}
      caption="A bot that really raises 75% of the time. Your guess leaves the default quickly, but never jumps on the first few hands."
    >
      <Draw h={238}>
        <path d={`M46 ${y(real)}H366`} className={s.dash} />
        <text x="46" y={y(real) - 9} className={s.soft}>What it really does: 75%</text>
        <path d={`M46 190H366`} className={s.axis} />
        <path d={`M${line}`} className={s.curve} />
        {marks.map((n) => (
          <g key={n}>
            <circle cx={x(n)} cy={y(blend(n, real))} r="5.5" className={s.point} />
            <text x={x(n) + (n === 10 || n === 0 ? 10 : 0)} y={y(blend(n, real)) + (n < 50 ? 14 : 23)} textAnchor={n < 50 ? "start" : "middle"} className={s.strong}>
              {pct(blend(n, real))}
            </text>
            <text x={x(n) + (n === 10 ? 5 : 0)} y="209" textAnchor="middle" className={s.soft}>
              {n}
            </text>
          </g>
        ))}
        <text x="206" y="231" textAnchor="middle" className={s.text}>actions you have seen</text>
      </Draw>
    </Figure>
  );
}

/* ---------- Kuhn poker ---------- */

export function KuhnTreeFigure() {
  type P = [number, number];
  const nodes: { at: P; who: string }[] = [
    { at: [208, 32], who: "Player 1" },
    { at: [112, 116], who: "Player 2" },
    { at: [304, 116], who: "Player 2" },
    { at: [168, 200], who: "Player 1" },
  ];
  const ends: { at: P; lines: string[] }[] = [
    { at: [50, 200], lines: ["Showdown", "for 1 chip"] },
    { at: [258, 200], lines: ["Player 1", "wins 1"] },
    { at: [350, 200], lines: ["Showdown", "for 2 chips"] },
    { at: [112, 284], lines: ["Player 2", "wins 1"] },
    { at: [224, 284], lines: ["Showdown", "for 2 chips"] },
  ];
  const edges: { a: P; b: P; say: string }[] = [
    { a: nodes[0].at, b: nodes[1].at, say: "check" },
    { a: nodes[0].at, b: nodes[2].at, say: "bet" },
    { a: nodes[1].at, b: ends[0].at, say: "check" },
    { a: nodes[1].at, b: nodes[3].at, say: "bet" },
    { a: nodes[2].at, b: ends[1].at, say: "fold" },
    { a: nodes[2].at, b: ends[2].at, say: "call" },
    { a: nodes[3].at, b: ends[3].at, say: "fold" },
    { a: nodes[3].at, b: ends[4].at, say: "call" },
  ];
  return (
    <Figure
      alt="The whole game as a tree. Player 1 checks or bets. After a check, player 2 checks, for a showdown worth 1 chip, or bets; then player 1 folds and player 2 wins 1, or calls, for a showdown worth 2 chips. After a bet, player 2 folds and player 1 wins 1, or calls, for a showdown worth 2 chips."
      caption="Every way a hand of Kuhn poker can go. Four places to decide, times three cards you might hold, makes the 12 decisions."
    >
      <Draw h={318}>
        {edges.map(({ a, b, say }) => (
          <g key={`${a}${b}`}>
            <path d={`M${a}L${b}`} className={s.branch} />
            <text x={(a[0] + b[0]) / 2 + (b[0] < a[0] ? -8 : 8)} y={(a[1] + b[1]) / 2 + 2} textAnchor={b[0] < a[0] ? "end" : "start"} className={s.soft}>
              {say}
            </text>
          </g>
        ))}
        {nodes.map(({ at, who }, i) => (
          <g key={i}>
            <rect x={at[0] - 40} y={at[1] - 16} width="80" height="32" rx="16" className={who === "Player 1" ? s.fillAccent : s.fillFelt} />
            <text x={at[0]} y={at[1] + 5} textAnchor="middle" className={who === "Player 1" ? s.onAccent : s.onFelt}>
              {who}
            </text>
          </g>
        ))}
        {ends.map(({ at, lines }) => (
          <g key={`${at}`}>
            <rect x={at[0] - 44} y={at[1] - 18} width="88" height="42" rx="6" className={s.leaf} />
            <text x={at[0]} y={at[1] - 1} textAnchor="middle" className={s.text}>{lines[0]}</text>
            <text x={at[0]} y={at[1] + 16} textAnchor="middle" className={s.soft}>{lines[1]}</text>
          </g>
        ))}
      </Draw>
    </Figure>
  );
}

export function RegretFigure() {
  const rows = [
    { name: "Rock", regret: 2 },
    { name: "Paper", regret: 6 },
    { name: "Scissors", regret: 0 },
  ];
  const total = 8;
  return (
    <Figure alt="Rock has a regret of 2 and is played 25% of the time. Paper has 6 and is played 75%. Scissors has 0 and is never played." caption="Each chip is one point of regret. A choice with three times the regret is played three times as often.">
      <span className={s.regrets}>
        {rows.map((r) => (
          <span key={r.name} className={s.regret}>
            <span>{r.name}</span>
            <span className={s.discs}>
              {Array.from({ length: total }, (_, i) => (
                <i key={i} data-on={i < r.regret || undefined} />
              ))}
            </span>
            <b>{pct(r.regret / total)}</b>
          </span>
        ))}
      </span>
    </Figure>
  );
}

