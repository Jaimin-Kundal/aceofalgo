# Ace of Algo — design

## World

**The high-limit room, where every player is a program.** Burgundy lacquer, polished brass, cream card stock, a deco fan-pattern carpet, and one emerald table under a warm lamp.

The table is the hero. Emerald belongs to the felt (and the ladder band, which is a table too), so the table always stands out from the room. Hand histories in monospace are the second voice: they show that these players are code.

Dark theme: burgundy room, brass accents. Light theme: cream paper, crimson accents. The 3D room, the crimson bands and the felt keep their colours in both; they are places, not surfaces.

This is casino glamour without money: no currency symbols, no slot machines, no jackpots, no neon, no gradient-filled text.

## Colour

Tokens live in `styles/tokens.css`.

| Role | Dark | Light | Use |
| --- | --- | --- | --- |
| `--ground` | `#16060a` | `#fbf3e4` | page background |
| `--surface`, `--surface-2` | `#260b12`, `#38121b` | `#f4e7cf`, `#ead8b8` | panels, inputs |
| `--ink`, `--ink-muted` | `#fff3dc`, `#d3b3a6` | `#2b0a10`, `#6d4740` | text |
| `--accent` / `--on-accent` | brass `#e5b54b` / `#240b11` | crimson `#a5122b` / `#fff3dc` | primary buttons, current item, first place |
| `--accent-text` | `#f0c565` | `#a01028` | accent used as text |
| `--lacquer` | `#7d0f22` | same | landing bands: roadmap, closing |
| `--felt` | `#0b5f42` | same | tables, second and third place |

Table styles in Settings: house felt, night blue, oxblood, slate. Cards are cream with a brass hairline; backs are crimson with brass. Suits always differ by shape; Settings offers a four-colour deck.

## Type

| Voice | Face | Use |
| --- | --- | --- |
| Display | **Rozha One** (one weight) | headings, card indices, large numbers. Sentence case, never faked bold, not below about 18 px |
| Body | **Hanken Grotesk** | everything people read, small rank numbers |
| Data | **Martian Mono** | hand logs, numbers in tables, code |

`"Display Fallback"` in `globals.css` matches Rozha One's width so headings don't re-wrap when the font loads.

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

## Other motion

- Landing headings turn up letter by letter (SplitText). Bot parts flip like cards. The closing section scrubs five cards into a royal flush.
- **Page changes:** a giant card back crosses the screen from left to right, always that way (`TransitionProvider.tsx`): 330 ms to cover, the page swaps underneath, 430 ms to reveal. Back and Forward start covered. Pages in the same section (match list, match, hand; leaderboard, bot profile) switch instantly, and so does everything with reduced motion.
- **Roadmap:** five face-down cards turn over one by one with the scroll, 10 to A of spades, into a royal flush (`Roadmap.tsx`, words in `config/event.ts`). Phones swipe through face-up cards; reduced motion shows them all face up.
- Inner pages: lesson cards are dealt in, the podium rises, the rating line draws once.
- Interface feedback takes 150 to 300 ms with `--ease-out`.
- **Reduced motion** (device or Settings): no smooth scrolling, pinned scenes, 3D or card travel.

## Shape and depth

4 px spacing base; controls 8 px radius, panels 12 px, playing cards about 12% of their width. Shadows belong to physical things (cards, chips, tables, table labels); the interface is flat with brass or crimson hairlines.

## Accessibility

4.5:1 text contrast in both themes, 2 px focus rings, 44 px controls, spoken card names, a live region for the Arena log, a table equivalent for charts.
