/**
 * Every event detail the site shows lives here. Organisers edit this file;
 * components only read from it. Leave a link as null to hide it.
 */

export type Faq = { q: string; a: string };

export const event = {
  name: "Ace of Algo",
  edition: "2027",
  institute: "IIITDM Jabalpur",
  instituteLong: "PDPM Indian Institute of Information Technology, Design and Manufacturing, Jabalpur",
  tagline: "Six seats. No humans. Every chip is played by code.",
  pitch:
    "Write a Python bot that plays six-player No-Limit Texas Hold’em on its own, then watch it climb a live ladder against everyone else’s.",

  /** Only Google accounts on this domain can register. */
  mailDomain: "iiitdmj.ac.in",
  /** Community group (WhatsApp, Discord…). null hides the link. */
  communityUrl: null as string | null,
  /** Starter kit download or repository. null hides the link. */
  starterKitUrl: "/starter-kit.zip" as string | null,
  /** Set to true once `pip install aceofalgo` works: see "Publishing the library" in SETUP.md. */
  libraryOnPip: false as boolean,
  contactEmail: null as string | null,

  entry: { rule: "One person, one bot", eligibility: "Any branch, any year" },
  entryFee: "Free",

  /** The landing page's five steps, dealt as 10 J Q K A of spades. */
  season: {
    heading: "Five steps to a royal flush",
    steps: [
      { rank: "10", title: "Register", text: "Sign in with your institute mail. It is free." },
      { rank: "J", title: "Build", text: "Start from the starter bot and make it yours." },
      { rank: "Q", title: "Submit", text: "Upload bot.py. It is checked before it plays." },
      { rank: "K", title: "Climb", text: "Play a new table every 15 minutes." },
      { rank: "A", title: "Champion", text: "Same cards for everyone. Top the leaderboard to win." },
    ],
  },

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
    strikePercent: 20,
    strikeAfter: 50,
    strikeRule: "A late answer, an answer that is not an action, or a crash is a strike, and the referee checks or folds for you. A bot with strikes on more than 20% of its decisions (counted from its 50th) folds the rest of the match.",
    submission: "One bot.py, at most 1 MB. NumPy allowed; trained weights packed inside the file.",
    maxFileMb: 1,
    uploadMinutes: 10,
    roundMinutes: 15,
    elo: { k: 32, opponents: 5, start: 1000, cautiousSigma: 350 },
    leaderboardOrder: "Cautious rating = rating − 2 × 350 / √(1 + matches played)",
    pool: "One pool: every bot can meet every other bot, from the first round to the last",
    champion: "There is no separate final. Whoever tops the leaderboard when the organisers end the league is champion.",
    money: "None. Entry is free and chips are points only: they cannot be bought, sold or exchanged for anything.",
  },

  faqs: [
    {
      q: "Do I need to be good at poker?",
      a: "No. The Learn track starts from the rules, and most strong bots are built on odds and careful testing, not on poker instinct. If you can write a Python class, you can enter.",
    },
    {
      q: "Can first-years join?",
      a: "Yes. Any branch, any year. A rule-based bot that folds weak hands and raises strong ones already beats two of the house bots.",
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
      a: "The referee checks if that is free, otherwise folds, and records a strike. A few strikes cost only those decisions; strikes on more than 20% of them fold the rest of the match. The next match starts clean, and your page shows what went wrong.",
    },
    {
      q: "How is luck handled?",
      a: "Every match plays the same 100 deals six times, and every bot moves one seat along between sessions. Each bot plays every seat’s cards from that seat, so a bot that wins with the cards another bot lost with is winning on skill.",
    },
    {
      q: "How do I register?",
      a: "Sign in with your @iiitdmj.ac.in Google account. Pick a name for your bot, build your avatar and you are in the pool. One person has one bot, and you can change both any time.",
    },
    {
      q: "How is the champion decided?",
      a: "By the leaderboard. Everyone plays in one pool from start to finish, and whoever is on top when the league ends wins. There is no separate final.",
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
