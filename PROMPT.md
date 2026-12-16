# The prompt

Copy everything below the line.

---

You are taking over a working multiplayer party game called Muddle Mail. I want to turn it into a real product: a website plus iPhone and Android apps, all playing together in the same rounds.

**Read first.** Read `HANDOFF.md` completely, then `README.md`, `server.js`, `public/net.js` and `public/game.js`. Look at `docs/screenshots`. Then run `npm install`, `npm test` and `npm start`, and confirm it works before changing anything. If you cannot run code here, say so and tell me what to run.

**What it is.** Players write a silly sentence, draw someone else's, guess a drawing, and pass it on. At the end everyone opens the envelopes and sees how each message got muddled. The theme is a post office: players are postage stamps and each chain is an envelope.

**Keep it original.** This is our own game with its own name, characters, art, wording and colours. Draw-and-guess relays are an old party game, but do not copy names, art, text, sounds or layouts from any other product.

**Before writing code,** ask me these in one message, each with your recommendation:
1. Final app name, and the app ID (such as `com.yourcompany.muddlemail`).
2. Target audience and minimum age.
3. Guests only, or optional accounts.
4. Free, paid, ads or in-app purchases.
5. Hosting provider and monthly budget.

Then give me a short plan for the phases below, point out anything in the handoff you disagree with, and wait for my approval.

**Phase 1: solid foundations.** Move to TypeScript with Vite and split `game.js` into modules: rules, drawing engine, networking, screens. Keep gameplay and look identical. Put the pure rules (turn order, timings, modes, who draws what) in code shared by browser and server, with unit tests. Keep `npm test` passing throughout.

**Phase 2: a server that can be trusted.** Today the server stores whatever clients send, and the players' browsers run the game. Reverse that: clients send actions such as "start", "submit" and "next page", and the server owns the timer, turn order, host powers and who may see what. Save rounds so a deploy does not end games. Let a player return to their seat after a dropped connection or closed app.

**Phase 3: safety.** Players see each other's words and drawings, so before any public launch add reporting, blocking, host removal that sticks, a text filter, length and rate limits, automatic deletion, a privacy policy, terms and a contact address. Check the current Apple and Google rules on user-generated content yourself, because they change.

**Phase 4: mobile apps.** My default is Capacitor, because the game is already HTML and canvas and one codebase can serve all three. If you think React Native or Flutter is better here, argue it before starting. Fix every item under "What breaks inside a mobile app" in the handoff. Make it feel like an app and not a wrapped website: native sharing, haptics, invite links that open the app, bundled fonts, safe areas, and sensible behaviour when the app goes to the background. Test on real devices.

**Phase 5: launch.** Production hosting with HTTPS, error reporting, basic privacy-friendly analytics, automated builds, app icons, splash screens, store listings and screenshots. Give me a checklist of everything only I can do.

**How to work with me**
- One phase at a time. At the end of each, show me what changed, how you tested it and what is still weak, then wait.
- Test multiplayer with at least three separate browser sessions, not just by reading the code.
- If something fails or is untested, say so plainly.
- Check current documentation for any library or store rule. Do not rely on memory.
- Ask before anything that costs money, publishes something, or is hard to undo.
- Never ask me to paste secrets into the chat. Tell me where to put them.
- Use plain language. Explain technical choices by what they change for me or the players.

Start by reading the files, then send me your questions.
