# Start here

This folder is everything needed to carry on building Muddle Mail in another AI account.

## Option A: a coding agent (recommended)

Claude Code, Codex, Cursor or similar. It can run the game and its test, which matters for this project.

1. Unzip this folder somewhere permanent and open it in the tool.
2. Save a starting point: `git init && git add -A && git commit -m "Starting point"`.
3. Paste everything under the line in `PROMPT.md` as your first message.
4. Answer its questions. The section below tells you what it will ask.

## Option B: a chat website

1. Upload `HANDOFF.md`, `server.js`, `package.json`, `tests/e2e.mjs` and the four files in `public/`.
2. Paste the prompt from `PROMPT.md`.
3. You will have to copy code back and forth and run it yourself, so use Option A if you can.

## Decide these first

| Question | If you are not sure |
| --- | --- |
| Is "Muddle Mail" the final name? | Keep it for now, but search the app stores, domains and trademarks before paying for anything |
| Who is it for, and what minimum age? | 13 and over. Games aimed at children have much stricter privacy and store rules |
| Do players need accounts? | No. Guests only, as it works today |
| How will it make money? | Free at launch |
| Monthly hosting budget? | One small always-on server |

## Accounts you will need to create yourself

- **Code:** GitHub, private repository.
- **Hosting:** one that runs an always-on Node process with WebSockets, such as Render, Railway or Fly.io. Plus a domain name.
- **iPhone:** Apple Developer Program, paid yearly. Building for iPhone also needs a Mac with Xcode, or a cloud build service.
- **Android:** Google Play Console, one-time fee. Personal accounts created after 13 November 2023 must run a closed test with at least 12 testers for 14 days before launch, so start recruiting early.

Never paste passwords, signing keys or API keys into an AI chat.
