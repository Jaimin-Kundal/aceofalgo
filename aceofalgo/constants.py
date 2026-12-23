"""League rules in one place. `web/config/event.ts` shows the same numbers; a test compares the two."""

SEATS = 6
SMALL_BLIND = 1
BIG_BLIND = 2
STACK = 200
DEALS = 100
SESSIONS = 6

ACT_MS = 100
RESET_MS = 2000
ON_HAND_END_MS = 20
# A bot is out of the match once more than this share of its decisions were strikes...
STRIKE_PERCENT = 20
# ...counted from this many decisions on, so one bad moment early on is forgiven.
STRIKE_AFTER = 50
# A bot that keeps the table waiting this long in total, counting late answers only, is out too.
LATE_TOTAL_MS = 20_000
# A bot silent for this long is stopped and folds until the session ends.
SILENT_MS = 1000

MAX_BYTES = 1024 * 1024
