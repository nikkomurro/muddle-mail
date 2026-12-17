// Plays every game mode to the end on one device, and checks what makes each mode different.
// Run with: npm test     (uses installed Chrome; or set BROWSER_PATH to any Chromium browser)
// Pages are opened with reduced motion, so drawings appear at once in the reveal instead of being replayed.
// Set SITE=https://your-address/ to check a hosted copy instead of starting a local server.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const PORT = 4392;
const LIVE = process.env.SITE;
const SITE = LIVE ? LIVE.replace(/\/?$/, '/') : `http://localhost:${PORT}/`;
const errors = [];

const server = LIVE
  ? null
  : spawn(process.execPath, ['src/server/server.ts'], {
      cwd: new URL('..', import.meta.url),
      env: { ...process.env, PORT, LIST_ROUNDS: 'off' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
if (server) await new Promise((r) => server.stdout.once('data', r));
const browser = await chromium.launch(
  process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' },
);

/** Whether a canvas has anything painted on it. */
const painted = (page, selector) =>
  page.evaluate(
    (s) =>
      [...document.querySelectorAll(s)].map((c) =>
        c
          .getContext('2d')
          .getImageData(0, 0, c.width, c.height)
          .data.some((v, i) => i % 4 === 3 && v),
      ),
    selector,
  );
/** Draws a stroke on the paper through points given as fractions of its width and height. */
async function stroke(page, ...points) {
  const box = await page.locator('.view').boundingBox();
  const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
  await page.mouse.move(...at(points[0]));
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...at(p), { steps: 6 });
  await page.mouse.up();
}
const ask = (page) => page.locator('.ask strong').textContent();

/** Sets up a game on one device with three players, no timer, and the given mode. */
async function start(mode) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${mode}: ${e.message}`));
  await page.goto(SITE);
  await page.click('#loc');
  await page.click(`[data-m="${mode}"]`);
  await page.click('[data-pace="off"]');
  assert.equal(await page.getAttribute(`[data-m="${mode}"]`, 'aria-pressed'), 'true');
  await page.click('#st');
  return page;
}
/** Takes the device from the "hand it to" screen into the next turn. */
async function open(page, turn) {
  await page.click('#ok');
  await page.waitForFunction(
    (n) => document.querySelector('.pips span')?.textContent.startsWith('Turn ' + n) && document.querySelector('#dn'),
    turn,
  );
}
async function write(page, turn, text) {
  await open(page, turn);
  await page.fill('#tx', text);
  await page.click('#dn');
}
/** Opens every page of the envelope, then looks through it again so all its pages are on show at once. */
async function reveal(page, total) {
  await page.waitForSelector('#reveal');
  for (let i = 0; i < 12 && (await page.locator('#nx').count()); i++) await page.click('#nx');
  await page.waitForSelector('#lk');
  await page.click('#lk');
  await page.waitForSelector('#sv');
  if (total) await page.waitForFunction((n) => document.querySelectorAll('.feed .pg').length === n, total);
}
/** What the reveal shows, page by page: the words, or whether the drawing has anything on it. */
const pages = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.feed .pg')].map((pg) => {
      const c = pg.querySelector('canvas');
      if (c)
        return c
          .getContext('2d')
          .getImageData(0, 0, 960, 600)
          .data.some((v, i) => i % 4 === 3 && v)
          ? 'drawing'
          : 'blank drawing';
      return pg.querySelector('.say')?.textContent;
    }),
  );
const save = async (page, button) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
};

try {
  /* the usual: write, draw, describe */
  {
    const page = await start('classic');
    await write(page, 1, 'A whale learning to skate');
    await open(page, 2);
    assert.equal(await ask(page), 'A whale learning to skate', 'the drawer sees the sentence');
    await stroke(page, [0.2, 0.5], [0.5, 0.2], [0.8, 0.5]);
    await page.click('#dn');
    await open(page, 3);
    assert.deepEqual(await painted(page, '.seen canvas'), [true], 'the describer sees the drawing');
    await page.fill('#tx', 'A rainbow over a hill');
    await page.click('#dn');
    await reveal(page, 3);
    assert.deepEqual(await pages(page), ['A whale learning to skate', 'drawing', 'A rainbow over a hill']);
    const png = await save(page, '#sv');
    assert.match(png.name, /^muddle-mail-.+\.png$/);
    assert.equal(png.bytes.subarray(1, 4).toString(), 'PNG');
    // The next envelope is started by the next player.
    await page.click('#ag');
    assert.equal(await page.locator('.mid h2').textContent(), 'Hand it to Player 2');
    await page.context().close();
    console.log('ok  the usual');
  }

  /* vanishing ink: lines disappear from the paper but are still sent */
  {
    const page = await start('ghost');
    await write(page, 1, 'A cat in a hat');
    await open(page, 2);
    await stroke(page, [0.2, 0.2], [0.8, 0.8]);
    assert.deepEqual(await painted(page, '.view'), [false], 'the line vanishes');
    await page.click('#dn');
    await write(page, 3, 'Something diagonal');
    await reveal(page, 3);
    assert.deepEqual(await pages(page), ['A cat in a hat', 'drawing', 'Something diagonal']);
    await page.context().close();
    console.log('ok  vanishing ink');
  }

  /* one line: only the pen, and only one stroke */
  {
    const page = await start('one');
    await write(page, 1, 'A snake');
    await open(page, 2);
    assert.equal(await page.isDisabled('[data-t="f"]'), true, 'fill is off');
    assert.equal(await page.isDisabled('[data-t="p"]'), false, 'the pen is on');
    await stroke(page, [0.1, 0.5], [0.4, 0.4], [0.9, 0.5]);
    await stroke(page, [0.5, 0.8], [0.6, 0.9]);
    assert.equal(await page.textContent('#toast'), 'One line only. Undo it to start again.');
    await page.click('#cl');
    assert.deepEqual(await painted(page, '.view'), [false], 'clear takes the line back');
    await stroke(page, [0.1, 0.5], [0.9, 0.5]);
    await page.click('#dn');
    await write(page, 3, 'A long road');
    await reveal(page, 3);
    assert.deepEqual(await pages(page), ['A snake', 'drawing', 'A long road']);
    await page.context().close();
    console.log('ok  one line');
  }

  /* quick look: see the drawing for 8 seconds, then redraw it */
  {
    const page = await start('copy');
    await open(page, 1);
    assert.equal(await ask(page), 'Draw anything you like');
    await stroke(page, [0.3, 0.3], [0.7, 0.7]);
    await page.click('#dn');
    for (const turn of [2, 3]) {
      await open(page, turn);
      await page.waitForSelector('.peek');
      assert.equal(await ask(page), 'Remember this');
      assert.deepEqual(await painted(page, '.peek canvas'), [true], 'the last drawing is shown');
      await stroke(page, [0.3, 0.7], [0.7, 0.3]);
      assert.deepEqual(await painted(page, '.view'), [false], 'no drawing while looking');
      await page.waitForSelector('.peek', { state: 'detached', timeout: 12000 });
      assert.equal(await ask(page), 'Redraw what you saw');
      await stroke(page, [0.3, 0.3], [0.7, 0.7]);
      await page.click('#dn');
    }
    await reveal(page, 3);
    assert.deepEqual(await pages(page), ['drawing', 'drawing', 'drawing']);
    await page.context().close();
    console.log('ok  quick look');
  }

  /* flipbook: each frame is drawn over the last, and the envelope plays as a moving picture */
  {
    const page = await start('flip');
    await open(page, 1);
    await stroke(page, [0.1, 0.5], [0.2, 0.5]);
    await page.click('#dn');
    for (const turn of [2, 3, 4]) {
      await open(page, turn);
      assert.deepEqual(await painted(page, '.under'), [true], 'the last frame shows through');
      await page.click('#tr');
      assert.deepEqual(await painted(page, '.view'), [true], 'tracing copies the last frame');
      await stroke(page, [0.1 + turn * 0.15, 0.5], [0.2 + turn * 0.15, 0.5]);
      await page.click('#dn');
    }
    // A flipbook opens in one step, then plays.
    await page.waitForSelector('#reveal');
    await page.click('#nx');
    await page.waitForFunction(() => /^Frame [1-4] by /.test(document.querySelector('.feed strong')?.textContent));
    assert.equal(await page.textContent('#nx'), 'Finish');
    await reveal(page);
    await page.waitForSelector('#gf');
    const file = await save(page, '#gf');
    assert.match(file.name, /\.gif$/);
    assert.equal(file.bytes.subarray(0, 6).toString(), 'GIF89a');
    assert.deepEqual([file.bytes.readUInt16LE(6), file.bytes.readUInt16LE(8)], [640, 400]);
    // The browser itself must be able to show it.
    const size = await page.evaluate(async (b64) => {
      const im = new Image();
      im.src = 'data:image/gif;base64,' + b64;
      await im.decode();
      return [im.naturalWidth, im.naturalHeight];
    }, file.bytes.toString('base64'));
    assert.deepEqual(size, [640, 400]);
    await page.context().close();
    console.log('ok  flipbook');
  }

  /* tall tale: only writing, and only the last line can be seen */
  {
    const page = await start('tale');
    await write(page, 1, 'Once a pigeon found a key');
    await open(page, 2);
    assert.equal(await ask(page), 'What happens next?');
    assert.equal(await page.textContent('.write.pair .hand'), '"...Once a pigeon found a key"');
    await page.fill('#tx', 'It opened the post office');
    await page.click('#dn');
    await open(page, 3);
    assert.equal(await page.textContent('.write.pair .hand'), '"...It opened the post office"');
    await page.fill('#tx', 'Nobody got their letters again');
    await page.click('#dn');
    await reveal(page, 3);
    assert.deepEqual(await pages(page), [
      'Once a pigeon found a key',
      'It opened the post office',
      'Nobody got their letters again',
    ]);
    await page.click('#qu');
    await page.waitForSelector('#home');
    await page.context().close();
    console.log('ok  tall tale');
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('\nAll modes passed');
} finally {
  await browser.close();
  if (server) await new Promise((r) => (server.once('exit', r), server.kill('SIGTERM')));
}
