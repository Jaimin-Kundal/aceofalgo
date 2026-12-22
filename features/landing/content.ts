/** Landing-page copy that is longer than a line. Event facts stay in config/event.ts. */
import { event } from "@/config/event";

const R = event.rules;

export const BOT_PARTS = [
  {
    id: "strength",
    title: "Hand strength",
    glyph: "stack",
    text: "First, how good are these cards right now? The league library ranks any 5 to 7 cards, so your bot never has to hard-code poker rules.",
    code: `from league import evaluate

def strength(self, obs):
    # Bigger score = better hand. Works preflop too.
    return evaluate(obs.hole_cards, obs.board)`,
  },
  {
    id: "odds",
    title: "Odds",
    glyph: "spiral",
    text: "Then, is calling worth it? Deal the unknown cards a few hundred times, count how often you win, and compare that with what the pot is offering.",
    code: `from league import equity

def worth_calling(self, obs):
    win = equity(obs.hole_cards, obs.board,
                 opponents=len(obs.active) - 1, samples=300)
    price = obs.to_call / (obs.pot + obs.to_call)
    return win > price   # e.g. 0.38 > 0.25: call`,
  },
  {
    id: "model",
    title: "Opponent model",
    glyph: "eye",
    text: `Your bot stays loaded for a whole session, so it can remember who bluffs and who only bets the nuts, and adjust within those ${R.dealsPerMatch} hands.`,
    code: `def on_hand_end(self, result):
    for a in result.history:
        self.seen[a.seat] += 1
        if a.kind == "raise":
            self.raises[a.seat] += 1

def aggression(self, seat):
    return self.raises[seat] / max(1, self.seen[seat])`,
  },
  {
    id: "strategy",
    title: "Strategy",
    glyph: "bolt",
    text: "Finally, pick an action. Start with rules, solve small games with CFR, or train a network with reinforcement learning and pack its weights into bot.py.",
    code: `import numpy as np

def act(self, obs):
    q = self.W @ features(obs)        # 5 values, one per action
    legal = [q[a] for a in obs.legal]
    return obs.legal[int(np.argmax(legal))]`,
  },
] as const;

export const ROADMAP = [
  { id: "register", card: "Ts", glyph: "badge", title: "Register", text: `Form a team of ${event.team.minSize} or ${event.team.maxSize} and sign up. ${event.entryFee}, ${event.team.eligibility.toLowerCase()}.` },
  { id: "build", card: "Js", glyph: "hex", title: "Build", text: "Start from the starter kit. Write act(obs), then test at home with play, eval and validate." },
  { id: "submit", card: "Qs", glyph: "bolt", title: "Submit", text: `Upload one bot.py of at most ${R.maxFileMb} MB. The referee checks that it loads and answers in time.` },
  { id: "ladder", card: "Ks", glyph: "ladder", title: "Ladder", text: `Every ${R.roundMinutes} minutes a new round seats your bot at a random table. Your Elo rating moves after every match.` },
  { id: "final", card: "As", glyph: "table", title: "Final", text: "Get past the secret gate bot, then play the final round robin. Most big blinds won is champion." },
] as const;
