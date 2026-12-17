# Muddle Mail

A multiplayer write, draw and guess party game, written in TypeScript. [Vite](https://vite.dev) builds the browser game; a small Node server runs online rounds. The server's only dependency is [`ws`](https://github.com/websockets/ws).

## Run it

Needs Node 22.18 or newer, which runs the server's TypeScript as it is.

```sh
npm install
npm run build    # builds the browser game into dist/
npm start        # http://localhost:3000
```

While changing the code, `npm run dev` instead: the page reloads when the browser code changes, and the server restarts when its code changes, which ends any round in progress.

To try an online round alone, open the site in three separate browser windows.

## Test it

```sh
npm test               # type checks, unit tests, a three-player game, and every mode on one device, in Chrome
npm run test:unit      # only the unit tests: rules, drawing format, fill, GIF, escaping
npm run test:devices   # every screen on 16 desktop, phone and tablet sizes, in Chrome, Firefox and Safari's engine
```

Set `BROWSER_PATH` to use another Chromium browser. `test:devices` also needs Playwright's Firefox and WebKit, once: `npx playwright-core install firefox webkit`. Set `SCREENSHOTS=some/folder` to save a picture of every screen on every device, `DEVICES=ipad,pixel` to check only some, `NO_WEB_FONTS=1` to check that every screen still fits when the Google fonts do not load, or `SITE=https://your-address/` to check a hosted copy.

## Put it online

Online rounds need a host that keeps a Node process running and allows WebSockets: a VPS, Render, Railway, Fly.io or anything that runs Docker.

- Build command `npm install && npm run build`, start command `npm start`. The server listens on `PORT`.
- Health check path: `/healthz`.
- **Run exactly one instance.** Rounds live in that process's memory, so two instances would not see each other's players. A restart or redeploy ends games in progress.
- Use HTTPS. The "Copy invite link" button needs it.

With Docker, which is how Render runs it (`render.yaml`). The image builds the game itself:

```sh
docker build -t muddle-mail .
docker run -p 3000:3000 muddle-mail
```

Behind nginx, pass WebSocket upgrades through:

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
  proxy_read_timeout 120s;
}
```

On static hosting (GitHub Pages, Netlify, S3) you can upload the `dist` folder after `npm run build`. Only "Play on this device" works there.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on |
| `LIST_ROUNDS` | off | `on` shows every open round on the home page. Good for an office, risky on a public site because strangers can join |
| `ROOM_IDLE_HOURS` | `6` | Rounds with no activity for this long are deleted |
| `MAX_MEMORY_MB` | `200` | Limit on stored drawings and text |

## Files

| File | What is in it |
| --- | --- |
| `index.html` | Page shell and dialogs |
| `src/shared/` | Used by both browser and server: the rules (`rules.ts`: modes, timers, turn order), prompts and names (`words.ts`), data shapes (`types.ts`), limits and the drawing format |
| `src/server/server.ts` | Sends the built game, holds live rounds, presence, limits |
| `src/client/main.ts` | Starts the game in the browser |
| `src/client/screens/` | One file per screen: home, lobby, one-device play, turn, waiting, reveal |
| `src/client/draw/` | Drawing engine, drawing tools, GIF maker |
| `src/client/online.ts`, `state.ts`, `net.ts` | Online rounds, what the browser knows, and the connection to the server |
| `src/client/style.css` | All styling. Colours are at the top |
| `tests/` | Browser tests. Unit tests sit next to the code they test, as `*.test.ts` |

## Good to know

- There are no accounts. Anyone with a round's code can join it, and the server trusts the players in a round, so a technical player could tamper with their own round.
- Nothing is written to disk. There is no moderation or profanity filter.
- Fonts load from Google Fonts.
