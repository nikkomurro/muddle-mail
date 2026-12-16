# Muddle Mail

A multiplayer write, draw and guess party game. Plain HTML, CSS and JavaScript in the browser, with a small Node server for online rounds. The only dependency is [`ws`](https://github.com/websockets/ws).

## Run it

Needs Node 18 or newer.

```sh
npm install
npm start        # http://localhost:3000
```

To try an online round alone, open the site in three separate browser windows.

## Test it

```sh
npm test               # plays a three-player game in Chrome
npm run test:devices   # every screen on 16 desktop, phone and tablet sizes, in Chrome, Firefox and Safari's engine
```

Set `BROWSER_PATH` to use another Chromium browser. `test:devices` also needs Playwright's Firefox and WebKit, once: `npx playwright-core install firefox webkit`. Set `SCREENSHOTS=some/folder` to save a picture of every screen on every device, or `DEVICES=ipad,pixel` to check only some.

## Put it online

Online rounds need a host that keeps a Node process running and allows WebSockets: a VPS, Render, Railway, Fly.io or anything that runs Docker.

- Build command `npm install`, start command `npm start`. The server listens on `PORT`.
- Health check path: `/healthz`.
- **Run exactly one instance.** Rounds live in that process's memory, so two instances would not see each other's players. A restart or redeploy ends games in progress.
- Use HTTPS. The "Copy invite link" button needs it.

With Docker:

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

On static hosting (GitHub Pages, Netlify, S3) you can upload just the `public` folder. Only "Play on this device" works there.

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
| `server.js` | Static files, live rounds, presence, limits |
| `public/index.html` | Page shell and dialogs |
| `public/style.css` | All styling. Colours are at the top |
| `public/game.js` | The game: prompts (`IDEAS`, `TALES`), modes (`MODES`), timers (`secs`), characters, drawing tools, screens |
| `public/net.js` | Browser side of `server.js`: live data, reconnecting, file saving |

## Good to know

- There are no accounts. Anyone with a round's code can join it, and the server trusts the players in a round, so a technical player could tamper with their own round.
- Nothing is written to disk. There is no moderation or profanity filter.
- Fonts load from Google Fonts.
