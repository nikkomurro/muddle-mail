# Muddle Mail handoff

State of the project as of 17 December 2026. The code is the authority if this document and the code disagree.

## Where things stand

A complete, playable game. Online rounds, six modes, drawing tools, reveal, reactions, picture and GIF export, one-device play, and layouts for phone, tablet and laptop. On 17 December 2026 the look and wording were redone so the game is its own: see [Look and voice](#look-and-voice).

Also on 17 December 2026 (phase 1 of `PROMPT.md`) the code moved to TypeScript, built by Vite, and the one 2,200-line `game.js` was split into modules. The rules shared by browser and server sit in `src/shared` with unit tests. Gameplay and look did not change: the old and new code were compared declaration by declaration, and the mode test below passes on both.

**Tested:** `npm test` type-checks everything, runs 62 unit tests, plays a full three-player game through the real server in separate browsers (including a reload mid-drawing, the host leaving, a server restart and hostile input), then plays all six modes to the end on one device and saves a picture and a GIF. The Docker image builds, serves, and passes the device test below.

**Also tested** (`npm run test:devices`): a one-device game on 16 screen sizes, from a 320px iPhone SE to a 1920px desktop, upright and sideways, in Chromium, Firefox and WebKit (Safari's engine). Each screen is checked for sideways scrolling, hidden or covered controls, text boxes that make iPhone zoom, and drawing that moves the page. Also one online round with Firefox on a desktop, an iPhone and an Android tablet in the same game, a palm resting on the paper while drawing, and reconnecting on return to the tab. It passes with the Google fonts loaded and with them blocked (`NO_WEB_FONTS=1`).

**Not tested:** real phones and tablets (the device test uses emulation, and WebKit on Windows is close to Safari but not the same), the share sheet, the on-screen keyboard, Firefox on Android, browsers older than about 2023, public hosting over HTTPS, slow networks, more than three players online, or many rounds at once.

**Not built:** accounts, saved history, moderation, analytics, error reporting, translations, mobile apps.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page shell and dialogs. Vite builds it, with everything in `src/client`, into `dist/` |
| `src/shared/rules.ts` | The rules: modes, timers, turns per envelope, who holds which envelope, spare prompts, new host |
| `src/shared/types.ts` | The shapes of rooms, players, turns, pages and drawing operations |
| `src/shared/words.ts`, `limits.ts`, `ops.ts`, `util.ts` | Prompts and names; sizes both sides agree on; reading and saving drawings; small helpers |
| `src/server/server.ts` | Sends `dist/`, holds live rounds in memory, relays presence. One dependency: `ws`. Node runs it as it is |
| `src/client/main.ts` | Starts the game: header buttons, connecting, round links, the clock |
| `src/client/state.ts` | What the browser knows (`S`), and saving to the server |
| `src/client/online.ts` | Making and joining rounds, saving turns, moving the game on, choosing a new host |
| `src/client/net.ts` | Connection to the server, also as `window.muddleNet` for tests |
| `src/client/render.ts` | Picks the screen for the current state |
| `src/client/screens/` | Home, game picker, lobby, one-device play, turn, waiting, reveal |
| `src/client/draw/` | Drawing engine (`engine.ts`), drawing tools (`pad.ts`), GIF maker (`gif.ts`) |
| `src/client/style.css` | All styling, with colours at the top |
| `src/**/*.test.ts` | Unit tests, run with Vitest |
| `tests/e2e.mjs` | The automated three-player playthrough |
| `tests/modes.mjs` | Every mode played to the end on one device |
| `tests/devices.mjs` | Every screen on 16 devices in three browser engines |
| `scripts/dev.ts` | `npm run dev` |
| `docs/screenshots` | Every main screen. The odd `<img ...>` text is the test checking that player text cannot inject code |
| `docs/identity/directions.html` | The three looks the owner chose from (A was chosen) and the planned play changes. Open it in a browser |
| `claude-artifact/index.html` | The earlier single-file version. Online play in it works only when published as a Claude artifact with the `db`, `room`, `user`, `downloads` and `ui` capabilities. Reference only |

`npm test` uses installed Chrome. To use another Chromium browser set `BROWSER_PATH`. Set `SCREENSHOTS=docs/screenshots` to refresh the images.

Commands: `npm run dev` while working; `npm run build` then `npm start` to run it as hosted; `npm run typecheck`, `npm run test:unit`, `npm test`, `npm run test:devices`.

## How a game works

1. The host creates a round and gets a four-letter code and an invite link (`#room-abcd`).
2. On start, player order is shuffled. There is one envelope per player.
3. Each turn, every player works on a different envelope: `envelope = (playerIndex - turn) mod players`.
4. A turn ends when everyone is done or time runs out. Unfinished work is submitted as it stands.
5. The host opens the envelopes page by page for everyone. Drawings replay stroke by stroke.
6. Afterwards anyone can browse and save envelopes, and the host can play again.

### Modes

| Key | Name | Minimum | Turns |
| --- | --- | --- | --- |
| `classic` | The usual | 3 | Write, draw, guess, draw, and so on |
| `ghost` | Vanishing ink | 3 | Same, but lines vanish when the pen lifts |
| `one` | One line | 3 | Same, but each drawing is a single stroke |
| `copy` | Quick look | 2 | Every turn is a drawing: see the last one for 8 seconds, redraw from memory |
| `flip` | Flipbook | 2 | Every turn is the next animation frame, with the last one showing through |
| `tale` | Tall tale | 2 | Every turn is text, and you see only the previous line |

Base times in seconds: first sentence 60, guess 45, drawing 100, one-line drawing 60, flipbook frame 75, story line 60. Pace multiplies these by 0.5, 1 or 2, or turns the timer off. Turns default to one per player, with a minimum of 3 (4 for flipbook).

### Cases already handled

- **Nobody writes a sentence:** a spare prompt is used.
- **A drawing arrives blank:** the next player is told and guesses anyway.
- **A player disappears:** after 15 seconds they count as done.
- **The host disappears:** after about 9 seconds the next player becomes host.
- **The page reloads:** the player returns to their seat with their drawing intact.
- **Someone joins mid-game:** they watch, then play the next one.

## Data

Documents on the server, all in memory. Their shapes are written down in `src/shared/types.ts`:

- `rooms/CODE`: `host, hostName, status (lobby|play|reveal), mode, pace, rounds, made, at, gid, order[], who{}, round, total, rev{b,s}`
- `rooms/CODE/players/PID`: `name, av, at`
- `rooms/CODE/turns/GID-turn-playerIndex`: `g, r, i, done`
- `rooms/CODE/pages/GID-envelope-turn`: `g, b, r, by, type, text` or `ops`

`gid` identifies one game within a round. `rev` is the reveal position: envelope `b`, pages shown `s`.

**Stamps** are five small numbers, `{b, c, e, m, h}`, kept from the first version's characters so older data still loads. The current look uses `c`, the ink (0 to 7), and `e`, the value printed in the corner (0 to 4). `stamp()` draws them with the player's initial.

**Drawings** are lists of operations on a 960 by 600 canvas, saved as a JSON string. Keep this format, because it makes replay, undo and small files possible.

| `k` | Meaning | `d` |
| --- | --- | --- |
| `p` | Pen. Empty colour means eraser | First point, then steps from each point to the next |
| `l` | Line | Two points |
| `r` / `R` | Box, outline or solid | Two corners |
| `o` / `O` | Oval, outline or solid | Two corners |
| `f` | Fill | One point |
| `x` | Clear | None |
| `i` | Flattened image, used when a drawing passes about 200 KB | `src` instead |

Also `c` colour, `w` width, `a` opacity. Fill is recalculated on each device, so a gap narrower than a pixel could in theory fill differently on two browsers.

## Known weaknesses

1. **The server trusts players.** Anyone with a round's code can change anything in that round. Host powers are enforced only in the browser.
2. **Players' browsers run the game.** The host's browser moves turns on, and others step in after a delay. Timers use each device's own clock.
3. **Memory only.** A restart ends all games. Only one server instance can run.
4. **Removing a player does not stick.** They can rejoin with the code.
5. **No moderation, filtering or reporting.**
6. **Round codes are short.** There are about 130,000. Messages are limited per connection, but nothing limits connections per address.
7. **The browser code is still dense.** It is split into modules now, but keeps the original short names, one shared state object (`S`), and screens built as HTML strings. Player text goes through `esc()`. Keep that rule if you keep this approach.
8. **Unit tests cover the shared rules, the drawing format, fill, the GIF maker, escaping and stamps.** Screens are covered only by the browser tests.
9. **Accessibility is partial.** Controls are labelled and work by keyboard and reduced motion is respected, but there has been no screen reader or contrast audit.
10. **Types are a promise, not a check.** Data from other browsers is assumed to have the shape in `types.ts`; nothing checks it on arrival. The code copes with missing fields in the places it always did, but the server should check data once it owns the game.
11. **Fonts come from Google.** Until they load, or if a network blocks them, a stand-in font is used. Every screen still fits (tested), but titles look different. Loading them also tells Google each player's network address. Bundling the fonts with the game fixes both.

## Works on every screen

- **Phones held sideways** (under 500px tall, at least 700px wide): colours and brush on the left, paper in the middle, tools and "Send it on" on the right. Narrower phones held sideways keep the stacked layout and scroll.
- **Opening envelopes on a phone held sideways** (under 500px tall, any width): the pages get the full height on the left; the envelopes, reactions and buttons stand in a column on the right.
- **Phones held upright** (600px wide or less): the drawing prompt gets a line of its own under the turn count and the timer, so long prompts do not push the paper down.
- **The narrowest phones** (370px wide or less): if the display font has not loaded, a button label wraps onto two lines instead of running off the screen. With the font loaded every label fits on one line.
- **Drawing:** one finger at a time. Once a stylus touches the paper, fingers and palms are ignored.
- **Phones and tablets** use the share sheet for "Send invite link" and for saving pictures. Desktops copy and download.
- **Coming back** to the tab or app reconnects at once.
- **Older browsers:** newer CSS has a plain fallback before it, so the paper still appears without container units.

## What breaks inside a mobile app

These assume Capacitor, where the game's files are served from the device. Its documentation gives the default origin as `capacitor://localhost` on iPhone and a `localhost` address on Android.

1. **Server address.** `src/client/net.ts` connects to whatever site the page came from, which on a phone is the phone itself. It needs a configured server URL.
2. **Invite links.** `inviteLink()` in `src/client/screens/lobby.ts` uses `location.origin`, so shared links would point at the phone. Use the public site's address, plus universal links (iPhone) and app links (Android) so links open the app.
3. **Saving pictures.** It uses a browser download link, which app web views generally do not support. Use native file and share plugins.
4. **Staying in your seat.** Player ID, current round and unfinished drawing are in `sessionStorage`, which is lost when the app closes. Move them to persistent storage.
5. **Backgrounding.** Phones suspend connections when someone switches apps, and after 15 seconds that player counts as done. Decide on a fair grace period and reconnect on return.
6. **Fonts** load from Google. Bundle them.
7. **Security policy.** The server's content policy covers only the website. The apps need their own, and the server should then accept connections only from the site and the apps.
8. **Android back button** should go back or ask before leaving a game.
9. **Keyboard.** Check that it does not cover the text box or the Done button.

## Store rules to plan for

Read the live versions, because they change.

- **Apple 1.2, user-generated content:** filtering, reporting with a timely response, blocking, and published contact details. <https://developer.apple.com/app-store/review/guidelines/>
- **Apple 4.2, minimum functionality:** an app must be more than a repackaged website.
- **Google Play testing:** personal accounts created after 13 November 2023 need a closed test with at least 12 testers for 14 days. <https://support.google.com/googleplay/android-developer/answer/14151465>
- **Google Play user-generated content policy:** not checked for this document.

## Decisions so far, and why

- **Original identity.** The post office theme, stamps, name and wording were made for this game. Keep it distinct from other drawing games. See [Look and voice](#look-and-voice).
- **No accounts.** Joining should take seconds.
- **Open rounds are hidden by default,** so strangers cannot wander into a public site's games. `LIST_ROUNDS=on` shows them.
- **No scores.** The reveal is the reward.
- **The desk shows the job:** cream paper to write and to describe, a manila desk to draw and to open envelopes.
- **TypeScript, with Vite for the browser** (phase 1). The server has no build step: Node 22.18 and later strip the types and run it as it is, so server files use only TypeScript that can be stripped (no enums, no parameter properties) and import with `.ts` endings. TypeScript 7 only checks; it writes no files.
- **The stylesheet is not minified,** because the minifier dropped fallbacks such as `height: 100vh` before `height: 100dvh`, which older phones need (`vite.config.ts`).
- **`npm start` does not build.** Some hosts remove the build tools after building, so a start command that builds would fail there.

## Look and voice

Chosen on 17 December 2026 so the game looks like nothing else. The mock-ups the owner chose from are in `docs/identity/directions.html`; this is look A, "Rubber stamp".

- **Picture:** paperwork from a slightly absurd post office, laid on a desk. Cream paper, rubber stamps in red, ballpoint blue for anything a player wrote.
- **Colours** (top of `style.css`): cream paper `#f3ecdc`, stamp red `#c2381e`, carbon blue `#2a3f95`, ink `#1e1b18`.
- **Type:** Big Shoulders Display for titles and buttons, in capitals. Public Sans for text. Patrick Hand for anything a player wrote, never in capitals. All are free Google Fonts.
- **Stamps:** each player is a printed stamp in their own ink, with their initial and a value in the corner. Tapping it changes the ink. A stamp is postmarked once its player has posted.
- **Voice:** a dry, kindly post office. Short plain sentences, at most one small joke per screen, no exclamation marks, no stacked puns. For example "Arrived blank. We regret the loss." Postal words only where they stay clear: envelope, post, send it on, sorting office.
- **Reveal:** pages come out of the envelope one under another, each with its sender's stamp, below the envelope's route: everyone it passed through, postmarked as their page appears. No chat bubbles.

**Placeholders to replace before a store release**

- The logo (typed as a rubber stamp) and the stamps (initials) need a designer and an illustrator.
- The example drawings on the home screen should come from a real round.
- The wording, the example sentences (`IDEAS`, `TALES`) and the default names (`NAMES`) were written with AI help. Steam shows an "AI Generated Content Disclosure" on the store page for AI-made art, sound or text that players see, so rewrite them or disclose them.

**Planned play changes,** once the server owns the game:

- **Rough handling:** pages can arrive with a coffee ring, a torn corner or a censor's black bar. The reveal shows what was sent and what arrived. Hosts can turn it off.
- **Claim your letter:** before the reveal, everyone tries to spot the last page of the envelope they started.
- **The stamp of the game:** the favourite page is printed as a postage stamp to save and share.
- **Misdelivered:** after each envelope, everyone points at the page where it went wrong, and it gets stamped.
- **Modes:** drop Quick look, Flipbook and Tall tale, which are close to modes in other drawing games. Add Telegram (written turns of a few words, in capitals) and Junk mail (every drawing must include a random object only the drawer knows about).

## Suggested direction

Capacitor around the existing web code, because the drawing engine and screens already work at phone size. The shared TypeScript rules are in place (phase 1); next, a server that owns the game state, using them, with Redis or Postgres behind it once deploys must not interrupt play. This is a recommendation, not a decision the owner has made.
