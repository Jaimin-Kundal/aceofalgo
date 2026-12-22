/**
 * Every event detail the site shows lives here. Organisers edit this file;
 * components only read from it. Leave a value as null to show "to be announced".
 */

export type ScheduleItem = {
  id: string;
  label: string;
  /** ISO date, e.g. "2027-01-15". null shows "To be announced". */
  date: string | null;
  detail: string;
};

export type Faq = { q: string; a: string };

export const event = {
  name: "Ace of Algo",
  edition: "2027",
  institute: "IIITDM Jabalpur",
  instituteLong: "PDPM Indian Institute of Information Technology, Design and Manufacturing, Jabalpur",
  tagline: "Six seats. No humans. Every chip is played by code.",
  pitch:
    "Write a Python bot that plays six-player No-Limit Texas Hold’em on its own, then watch it climb a live ladder against everyone else’s.",

  /** Registration form URL. null: the Register button scrolls to the closing section. */
  registrationUrl: null as string | null,
  /** Community group (WhatsApp, Discord…). null hides the link. */
  communityUrl: null as string | null,
  /** Starter kit download or repository. null hides the link. */
  starterKitUrl: null as string | null,
  contactEmail: null as string | null,

  team: { minSize: 1, maxSize: 2, eligibility: "Any branch, any year" },
  entryFee: "Free",
  prizes: "To be announced",

  schedule: [
    { id: "register", label: "Registration opens", date: null, detail: "Form a team of 1 or 2 and register." },
    { id: "workshops", label: "Weekly workshops", date: null, detail: "Poker basics, odds, CFR and reinforcement learning, one evening a week." },
    { id: "ladder", label: "Practice ladder goes live", date: null, detail: "Submit any time; a new round starts every 15 minutes." },
    { id: "freeze", label: "Submissions close", date: null, detail: "Your last valid bot.py is the one that plays the final." },
    { id: "final", label: "Final", date: null, detail: "Gate against the secret house bots, then the final round robin." },
  ] satisfies ScheduleItem[],

  /** League rules. Shown on the landing page, in Learn and in the Arena. */
  rules: {
    game: "Six-player No-Limit Texas Hold’em",
    seats: 6,
    emptySeats: "Empty seats are filled by house bots",
    smallBlind: 1,
    bigBlind: 2,
    startingStack: 200,
    stackResets: "Every bot starts every hand with 200 chips (100 big blinds)",
    actions: [
      { code: "0", meaning: "Fold" },
      { code: "1", meaning: "Check, or call the current bet" },
      { code: "2", meaning: "Raise half the pot" },
      { code: "3", meaning: "Raise the full pot" },
      { code: "4", meaning: "All-in" },
      { code: '("raise", amount)', meaning: "Raise to exactly amount chips in total this street" },
    ],
    dealsPerMatch: 100,
    sessionsPerMatch: 6,
    handsPerMatch: 600,
    memory: "Kept within a session, wiped between sessions",
    language: "Python 3.11",
    libraries: "The standard library, NumPy and the league library",
    hardware: "1 CPU core, 512 MB RAM, no GPU, no network, no file access",
    actMs: 100,
    resetMs: 2000,
    onHandEndMs: 20,
    strikeLimit: 6,
    strikeRule: "A late answer counts as a strike. The 6th strike in a match folds the bot’s remaining hands.",
    submission: "One bot.py, at most 1 MB. NumPy allowed; trained weights packed inside the file.",
    maxFileMb: 1,
    roundMinutes: 15,
    elo: { k: 32, opponents: 5, start: 1000, cautiousSigma: 350 },
    leaderboardOrder: "Cautious rating = rating − 2 × 350 / √(1 + matches played)",
    final:
      "Gate against secret house bots, a Swiss cut only if needed, then a round robin of random tables. Most big blinds won is champion.",
    finalTieBreaks: [
      "Most big blinds won across the final round robin",
      "Then: most big blinds won in head-to-head tables between the tied bots",
      "Then: higher cautious rating on the ladder when submissions closed",
    ],
    money: "None. Entry is free and chips are points only: they cannot be bought, sold or exchanged for anything.",
  },

  /** Final results. Hidden on the leaderboard until published is true. */
  final: {
    published: false,
    standings: [] as { botId: string; bbWon: number }[],
  },

  faqs: [
    {
      q: "Do I need to be good at poker?",
      a: "No. The Learn track starts from the rules, and most strong bots are built on odds and careful testing, not on poker instinct. If you can write a Python class, you can enter.",
    },
    {
      q: "Can first-years join?",
      a: "Yes. Any branch, any year. A rule-based bot that folds weak hands and raises strong ones already beats two of the house bots, and the workshops take you from there.",
    },
    {
      q: "Is any money involved?",
      a: "No, never. Entry is free and chips are points only. They cannot be bought, sold or exchanged for anything.",
    },
    {
      q: "Can I use neural networks?",
      a: "Yes, as long as the bot runs with NumPy alone. Train with anything you like on a laptop or Colab, then pack the weights inside bot.py (at most 1 MB) and run the forward pass in NumPy. Each decision has 100 ms.",
    },
    {
      q: "What happens if my bot crashes?",
      a: "The referee takes a safe fallback for that decision and records a strike. The 6th strike in a match folds your bot’s remaining hands in that match. The next match starts clean, and you can submit a fixed bot at any time.",
    },
    {
      q: "How is luck handled?",
      a: "Every match plays the same 100 deals six times, and every bot moves one seat along between sessions. Each bot plays every seat’s cards from that seat, so a bot that wins with the cards another bot lost with is winning on skill.",
    },
    {
      q: "Is there a prize?",
      a: "Prizes are to be announced.",
    },
  ] satisfies Faq[],

  footerLinks: [
    { label: "Arena", href: "/arena" },
    { label: "Learn", href: "/learn" },
    { label: "History", href: "/history" },
    { label: "Leaderboard", href: "/leaderboard" },
    { label: "Settings", href: "/settings" },
  ],
} as const;

export type EventConfig = typeof event;

export function formatScheduleDate(date: string | null): string {
  if (!date) return "To be announced";
  const d = new Date(date + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
