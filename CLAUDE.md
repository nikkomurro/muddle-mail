# Muddle Mail

Multiplayer write, draw and guess party game. Read `HANDOFF.md` before changing anything: it has the game rules, data format, known weaknesses and past decisions.

- Run: `npm run dev` while working, or `npm run build` then `npm start`, at http://localhost:3000. Test: `npm test`. Set `BROWSER_PATH` if Chrome is not installed.
- Needs Node 22.18 or newer: Node runs the server's TypeScript directly. Server and shared files use only TypeScript that can be stripped (no enums, no parameter properties) and import each other with `.ts` endings.
- `npm test` must pass before work is called done. It plays a real three-player game.
- Player names, sentences and drawings are untrusted. Never put them in HTML unescaped.
- Keep the drawing operation format readable by older code, or convert it.
- Keep the game's identity original: own name, characters, art and wording.
- The owner prefers plain language, one phase at a time, and to be asked before anything public, paid or hard to undo.
