import { event } from "@/config/event";
import s from "./learn.module.css";

const R = event.rules;

/** The league rules, read from config/event.ts so lessons never drift from them. */
export function RulesFromConfig() {
  const rows: [string, string][] = [
    ["Game", `${R.game}. ${R.emptySeats}.`],
    ["Blinds and stacks", `Blinds ${R.smallBlind} and ${R.bigBlind} chips. ${R.stackResets}.`],
    ["Actions", R.actions.map((a) => `${a.code}: ${a.meaning}`).join(" · ")],
    ["Match", `${R.dealsPerMatch} deals played in ${R.sessionsPerMatch} sessions; bots move one seat along between sessions; random seating each match; ${R.handsPerMatch} hands.`],
    ["Bot memory", R.memory],
    ["Time", `${R.actMs} ms per decision, ${R.resetMs / 1000} s for reset(), ${R.onHandEndMs} ms for on_hand_end(). ${R.strikeRule}`],
    ["Sandbox", R.hardware],
    ["Submission", R.submission],
    ["Ladder", `A round every ${R.roundMinutes} minutes; Elo with K = ${R.elo.k} split across ${R.elo.opponents} opponents; everyone starts at ${R.elo.start}.`],
    ["Leaderboard order", R.leaderboardOrder],
    ["Pool", `${R.pool}.`],
    ["Champion", R.champion],
    ["Money", R.money],
  ];
  return (
    <div className={s.tableScroll}>
      <table className={s.rulesTable}>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
