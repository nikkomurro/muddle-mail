// Plays a full three-player game through the real server, in three separate browsers.
// Run with: npm test     (uses installed Chrome; or set BROWSER_PATH to any Chromium browser)
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import WebSocket from 'ws';

const PORT = 4390;
const SITE = `http://localhost:${PORT}/`;
const SHOTS = process.env.SCREENSHOTS; // optional folder to save screenshots in
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

async function boot() {
  const child = spawn(process.execPath, ['src/server/server.ts'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT, LIST_ROUNDS: 'off' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => child.stdout.once('data', r));
  return child;
}
const stop = (child) => new Promise((r) => (child.once('exit', r), child.kill('SIGTERM')));

let server = await boot();
const browser = await chromium.launch(
  process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' },
);

async function open(url, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  return page;
}
const shot = async (page, name) => {
  if (!SHOTS) return;
  await mkdir(SHOTS, { recursive: true });
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const ready = (page) => page.waitForFunction(() => !document.querySelector('#mk').disabled);

async function drawHouse(page) {
  const box = await page.locator('.view').boundingBox();
  const at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
  const drag = async (...points) => {
    await page.mouse.move(...at(...points[0]));
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(...at(...p), { steps: 8 });
    await page.mouse.up();
  };
  const use = (tool, colour) => page.click(`[data-c="${colour}"]`).then(() => page.click(`[data-t="${tool}"]`));
  await use('R', '#ff8a1f');
  await drag([0.3, 0.48], [0.62, 0.86]);
  await use('p', '#8a1c1c');
  await drag([0.26, 0.5], [0.46, 0.2], [0.66, 0.5], [0.26, 0.5]);
  await use('f', '#e5342b');
  await page.mouse.click(...at(0.46, 0.38));
  await use('O', '#f5b800');
  await drag([0.74, 0.1], [0.88, 0.32]);
  await use('p', '#241a3d');
  await drag([0.38, 0.6], [0.38, 0.62]);
  await drag([0.54, 0.6], [0.54, 0.62]);
  await drag([0.38, 0.72], [0.46, 0.78], [0.54, 0.72]);
}

try {
  /* create, invite, join */
  const ana = await open(SITE);
  await ready(ana);
  await ana.fill('#nm', 'Ana');
  await shot(ana, '1-home');
  await ana.click('#mk');
  await ana.waitForSelector('.codebox');
  const invite = ana.url();
  assert.match(invite, /#room-[a-z]{4}$/);

  const bo = await open(invite);
  await bo.waitForSelector('.codebox');
  const cy = await open(SITE);
  await ready(cy);
  await cy.fill('#nm', 'Cy');
  await cy.fill('#cd', invite.slice(-4));
  await cy.click('#jf button');
  await cy.waitForSelector('.codebox');
  const players = [ana, bo, cy];
  await ana.waitForFunction(
    () =>
      document.querySelectorAll('.crew li:not([aria-hidden])').length === 3 &&
      !document.querySelector('.crew .away') &&
      !document.querySelector('#st').disabled,
  );
  await shot(ana, '2-lobby');
  await ana.click('#st');
  console.log('ok  create, invite link and code');

  /* three turns */
  const lines = ['A house that is happy to see you', 'Orange building smiles at the sun'];
  for (let turn = 1; turn <= 3; turn++) {
    for (const p of players)
      await p.waitForFunction(
        (n) =>
          document.querySelector('.pips span')?.textContent.startsWith('Turn ' + n) && document.querySelector('#dn'),
        turn,
        { timeout: 15000 },
      );
    for (const p of players) {
      if (turn === 2) {
        await drawHouse(p);
        if (p === bo) {
          await bo.reload();
          await bo.waitForSelector('.view');
          await sleep(400);
          const kept = await bo.evaluate(() =>
            document.querySelector('.view').getContext('2d').getImageData(0, 0, 960, 600).data.some((v) => v),
          );
          assert.ok(kept, 'a reload keeps the drawing');
        }
      } else await p.fill('#tx', p === cy ? '<img src=x onerror=alert(1)>' : lines[(turn - 1) / 2]);
      if (p === ana) await shot(ana, ['3-write', '4-draw', '5-guess'][turn - 1]);
      await p.click('#dn');
    }
  }
  console.log('ok  write, draw and guess, with a reload mid-drawing');

  /* reveal */
  for (const p of players) await p.waitForSelector('#reveal', { timeout: 15000 });
  for (let i = 0; i < 3; i++) {
    await ana.click('#nx');
    await sleep(i === 1 ? 4500 : 600);
  }
  await bo.click('[data-x="0"]');
  await sleep(400);
  for (const p of players) assert.equal(await p.locator('.ink').count(), 1, 'everyone sees the stamp');
  await shot(cy, '6-reveal');
  for (let i = 0; i < 20 && (await ana.locator('#nx').count()); i++) {
    await ana.click('#nx');
    await sleep(900);
  }
  for (const p of players) assert.equal(await p.locator('.feed img').count(), 0, 'player text is never HTML');
  await bo.click('.pile [data-b="0"]');
  const [file] = await Promise.all([bo.waitForEvent('download'), bo.click('#sv')]);
  assert.match(file.suggestedFilename(), /\.png$/);
  await ana.click('#ag');
  for (const p of players) await p.waitForSelector('.codebox');
  console.log('ok  reveal, stamps, saving and play again');

  /* the host leaves */
  await ana.context().close();
  await Promise.any([bo, cy].map((p) => p.waitForSelector('#st', { timeout: 20000 })));
  console.log('ok  another player becomes host');

  /* hostile input */
  const socket = new WebSocket(`ws://localhost:${PORT}/ws`);
  const answers = new Map();
  socket.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.id) answers.set(m.id, m.code ?? 'ok');
  });
  await new Promise((r) => socket.once('open', r));
  socket.send('nonsense');
  [
    { id: 1, op: 'list', path: 'rooms', where: [] },
    { id: 2, op: 'get', path: '../server.js' },
    { id: 3, op: 'set', path: 'rooms/QQQQ/pages/x', data: { a: 1 } },
  ].forEach((m) => socket.send(JSON.stringify(m)));
  await sleep(300);
  for (const id of [1, 2, 3]) assert.equal(answers.get(id), 'invalid_argument');
  socket.close();
  console.log('ok  hostile input is refused');

  /* restart: rounds live in memory, so players go home and can start again */
  await stop(server);
  server = await boot();
  await bo.waitForSelector('#home', { timeout: 20000 });
  await ready(bo);
  await bo.click('#mk');
  await bo.waitForSelector('.codebox');
  console.log('ok  recovers from a server restart');

  /* phone size, one device */
  const phone = await open(SITE, { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  await ready(phone);
  await shot(phone, '7-phone-home');
  await phone.click('#loc');
  await phone.click('#st');
  await phone.click('#ok');
  await phone.fill('#tx', 'A house that is happy to see you');
  await phone.click('#dn');
  await phone.click('#ok');
  await phone.waitForSelector('.view');
  await drawHouse(phone);
  assert.ok((await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  await shot(phone, '8-phone-draw');
  console.log('ok  one-device play at phone size');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('\nAll passed');
} finally {
  await browser.close();
  await stop(server);
}
