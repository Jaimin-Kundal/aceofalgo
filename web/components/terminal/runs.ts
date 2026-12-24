import type { TerminalRun } from "./Terminal";

/** Copied from a real run of the starter bot with the published library. */
export const INSTALL: TerminalRun = { cmd: "pip install aceofalgo" };
export const NEW_BOT: TerminalRun = { cmd: "aceofalgo new my_bot.py", out: ["Wrote my_bot.py. Try: aceofalgo play my_bot.py"] };
export const EVAL: TerminalRun = {
  cmd: "aceofalgo eval my_bot.py --vs station --matches 2",
  out: [
    "Match 1: place 1, +475.8 bb/100",
    "Match 2: place 1, +350.8 bb/100",
    "",
    "Average over 2 matches (1200 hands), in bb/100:",
    "  You              +413.2",
    "  Station          -14.0",
    "  Station          -87.2",
    "  Station          -88.0",
    "  Station          -110.7",
    "  Station          -113.3",
  ],
};
export const VALIDATE: TerminalRun = {
  cmd: "aceofalgo validate my_bot.py",
  ok: "PASSED: a full match with 0 strikes. Slowest decision 18 ms of 100.",
};
