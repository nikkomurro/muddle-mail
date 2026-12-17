// npm run dev: the game at http://localhost:3000 while you work on it.
// Vite sends the page and reloads it when the browser code changes. The game server restarts when its code changes,
// which ends any round in progress, as rounds live in memory.
import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import { GAME_SERVER_PORT } from '../vite.config.ts';

const game = spawn(process.execPath, ['--watch', 'src/server/server.ts'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: String(GAME_SERVER_PORT) },
});
const page = await createServer();
await page.listen();
page.printUrls();

const stop = async () => {
  game.kill();
  await page.close();
  process.exit();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
game.on('exit', (code) => {
  if (code) console.error(`The game server stopped (code ${code}).`);
});
