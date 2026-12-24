# Ace of Algo — design

## World

**A cartoon card room run by robots.** The colours come from the players' own robots: lilac, sun yellow, sky blue and cherry red, on cream paper or deep plum, around one emerald table. It is loud on purpose, and flat: big blocks of one colour, thick type, robots leaning in from the edges.

The table is the hero. Emerald belongs to the felt (and the ladder and house-bot bands, which are tables too), so the table always stands out. Hand histories in monospace are the second voice: they show that these players are code.

The bright bands, the 3D room and the felt keep their colours in both themes; they are places, not surfaces. Reading and working areas (lessons, rules, forms, the Arena controls) stay on the plain ground, so the colour never competes with the text.

No currency symbols, slot machines, jackpots, neon glow or gradient-filled text.

## Colour

Tokens live in `styles/tokens.css`.

| Role | Dark | Light | Use |
| --- | --- | --- | --- |
| `--ground` | plum `#1b1124` | cream `#fff6e4` | page background |
| `--surface`, `--surface-2` | `#2a1c3a`, `#3b2950` | `#f1e8ff`, `#e2d2ff` | panels, inputs |
| `--ink` | `#fff6e4` | `#1f1230` | text |
| `--accent` | sun `#ffc93d` | cherry `#d11f47` | primary buttons, current item, first place |
| `--felt` | `#0b7d55` | same | tables, second and third place |

Four band colours, the same in both themes: `--lilac #b794ff`, `--sun #ffc93d`, `--sky #6cbcff`, `--cherry #d11f47`.

- Put class `pop` on a lilac, sun or sky band. It switches text and controls to dark ink; `data-tone="sun"` also makes buttons ink, since a yellow button disappears there. Cherry takes cream text.
- One band colour per section, never two next to each other with the same colour, never a gradient between them.
- Page titles sit in `components/ui/PageBand.tsx`. Its `bot` prop lets a robot lean in from the bottom edge. Lessons and rules have no band.

Table styles in Settings: house felt, night blue, oxblood, slate. Suits always differ by shape; Settings offers a four-colour deck.

## Type

| Voice | Face | Use |
| --- | --- | --- |
| Display | **Dela Gothic One** (one weight) | headings, card indices, large numbers. Sentence case, never faked bold, not below about 18 px. It is very wide: check that long words fit their column |
| Body | **Figtree** | everything people read, small rank numbers |
| Data | **Martian Mono** | hand logs, numbers in tables, code |

`"Display Fallback"` in `globals.css` matches the display face's width so headings don't re-wrap when the font loads.

## Writing the lessons

Readers may know neither poker nor machine learning. Give the example before the rule, explain a word the first time it is used, and keep one idea per paragraph. Short, ordinary sentences; no slogans.

## The 3D table

`features/landing/three/tableScene.ts` owns the scene; `features/landing/Stage.tsx` connects it to the page. One canvas stays on screen while the first sections scroll over it, and the camera follows:

1. **Hero:** from the rail; a real hand plays between house bots.
2. **The bot's view:** the camera sits in the winner's chair, behind its two cards.
3. **How a hand is played:** from above; each scroll step deals a street.
4. **Luck, cancelled:** overhead; cards stay, six tokens move one seat per session.

Sections pass the table a hand and a moment with `useFeed(view, feed)`; the scene works out what has to move. Every texture is drawn in `textures.ts`: no downloaded decks or images.

It loads after the headline, pauses when hidden or off screen, and drops resolution, then shadows, on slow devices. Without WebGL, or with reduced motion, each section draws the 2D table (`components/table/PokerTable.tsx`).

## Avatars

Every bot has a small robot drawn from parts (`components/avatar/Avatar.tsx`, options in `lib/avatar.ts`): head, eyes, mouth, hat, outfit, card pattern and four colours. A bot without its own choice gets one worked out from its id, so it never changes. Use the avatar wherever a bot is named in a list, a podium or a profile, always next to the name. On `/me` it sits on the player's own ace. Hats in the head's colour get an outline.

## Lesson illustrations

Every lesson has a picture on its card (`features/learn/figures/Cover.tsx`) and at least two inside it (`poker.tsx`, `training.tsx`). They are drawn in code from the site's own cards, chips and robots, so they follow the theme, the table style and the four-colour deck.

- Numbers come from the engine or the lesson's own example (`data.ts`), and `tests/figures.test.ts` checks them.
- Each `Figure` has `alt`, which says everything the drawing shows, and a caption that adds the point.
- Drawings are 400 units wide with 14.5-unit text, so words stay readable on a phone. Rows of boxes turn into columns.

## The way in

- **Terminal** (`components/terminal/`): commands with a Copy button each and what they print. `runs.ts` holds text copied from a real run; replace it with another real run, never with made-up output. It stays dark in both themes, like the felt.
- **House bots** (`features/house/HouseBots.tsx`): the five bots as a hand of cards on the felt. Pick one to see how it plays, how to play it and the command to try. Used on the landing page and on the Leaderboard before the first round. The advice must agree with `lib/poker/bots`.
- **Before the first match**, a page shows what will be there instead of a blank: History shows a finished example hand, Leaderboard the house bots. Filters appear once there is something to filter.
- **Scroll scenes stay short.** A pinned step gets about a third of a screen of scrolling or less; the landing page is a route to Register, not a film.

## Other motion

- Landing headings turn up letter by letter (SplitText). Bot parts flip like cards. The closing section scrubs five cards into a royal flush.
- **Page changes:** a giant card back crosses the screen from left to right, always that way (`TransitionProvider.tsx`): 330 ms to cover, the page swaps underneath, 430 ms to reveal. Back and Forward start covered. Pages in the same section (match list, match, hand; leaderboard, bot profile) switch instantly, and so does everything with reduced motion.
- **Roadmap:** five face-down cards turn over one by one with the scroll, 10 to A of spades, into a royal flush (`Roadmap.tsx`, words in `config/event.ts`). Phones swipe through face-up cards; reduced motion shows them all face up.
- Inner pages: lesson cards are dealt in, the podium rises, the rating line draws once.
- Interface feedback takes 150 to 300 ms with `--ease-out`.
- **Reduced motion** (device or Settings): no smooth scrolling, pinned scenes, 3D or card travel.

## Shape and depth

4 px spacing base; controls 8 px radius, panels 12 px, large panels 16 px, playing cards about 12% of their width. Shadows belong to physical things (cards, chips, tables, table labels); the interface is flat with thin hairlines.

## Accessibility

4.5:1 text contrast in both themes, 2 px focus rings, 44 px controls, spoken card names, a live region for the Arena log, a table equivalent for charts.
