// Checks the game on desktop, phone and tablet sizes in all three browser engines:
// Chromium (Chrome, Edge, Android), Firefox, and WebKit (the engine behind Safari on Mac, iPhone and iPad).
// Run with: npm run test:devices
// Needs: installed Chrome (or BROWSER_PATH), plus `npx playwright-core install firefox webkit` once.
// Set SCREENSHOTS=some/folder to save a picture of every screen on every device.
// Set SITE=https://your-address/ to check a hosted copy instead of starting a local server.
// The server-restart check is then skipped, since it needs to stop the server.
// Set NO_WEB_FONTS=1 to block the Google fonts, as a slow or filtered network might. Every screen should still fit.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit, devices } from 'playwright-core';

const PORT = 4391;
const LIVE = process.env.SITE;
const SITE = LIVE ? LIVE.replace(/\/?$/, '/') : `http://localhost:${PORT}/`;
const SHOTS = process.env.SCREENSHOTS;
const ONLY = process.env.DEVICES?.split(',').map((s) => s.trim().toLowerCase());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DEVICES = [
  { name: 'Desktop Chrome 1920', engine: 'chromium', ctx: { viewport: { width: 1920, height: 1080 } } },
  { name: 'Desktop Firefox', engine: 'firefox', ctx: { viewport: { width: 1280, height: 800 } } },
  { name: 'Desktop Safari', engine: 'webkit', ctx: { viewport: { width: 1280, height: 800 } } },
  { name: 'Small laptop', engine: 'chromium', ctx: { viewport: { width: 1024, height: 640 } } },
  { name: 'iPhone SE', engine: 'webkit', ctx: devices['iPhone SE'] },
  { name: 'iPhone SE landscape', engine: 'webkit', ctx: devices['iPhone SE landscape'] },
  { name: 'iPhone SE 3rd gen', engine: 'webkit', ctx: devices['iPhone SE (3rd gen)'] },
  { name: 'iPhone 15', engine: 'webkit', ctx: devices['iPhone 15'] },
  { name: 'iPhone 15 landscape', engine: 'webkit', ctx: devices['iPhone 15 landscape'] },
  { name: 'Pixel 7', engine: 'chromium', ctx: devices['Pixel 7'] },
  { name: 'Pixel 7 landscape', engine: 'chromium', ctx: devices['Pixel 7 landscape'] },
  { name: 'iPad', engine: 'webkit', ctx: devices['iPad (gen 7)'] },
  { name: 'iPad landscape', engine: 'webkit', ctx: devices['iPad (gen 7) landscape'] },
  { name: 'iPad Pro landscape', engine: 'webkit', ctx: devices['iPad Pro 11 landscape'] },
  { name: 'Android tablet', engine: 'chromium', ctx: devices['Galaxy Tab S9'] },
  { name: 'Android tablet landscape', engine: 'chromium', ctx: devices['Galaxy Tab S9 landscape'] },
];

/* ---------- server and browsers ---------- */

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

const engines = {};
async function engine(name) {
  if (!engines[name])
    engines[name] =
      name === 'chromium'
        ? chromium.launch(
            process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' },
          )
        : { firefox, webkit }[name].launch();
  return engines[name];
}

const problems = [];
const notes = [];
const problem = (device, msg) => problems.push(`${device}: ${msg}`);

async function open(device, url) {
  const browser = await engine(device.engine);
  // Firefox does not support phone emulation, and every desktop profile here is mouse only.
  const { defaultBrowserType, ...ctx } = device.ctx;
  const context = await browser.newContext(ctx);
  if (process.env.NO_WEB_FONTS) await context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const page = await context.newPage();
  page.device = device;
  page.touch = !!ctx.hasTouch;
  page.on('pageerror', (e) => problem(device.name, 'page error: ' + e.message));
  await page.goto(url);
  return page;
}
const press = (page, sel) => (page.touch ? page.tap(sel) : page.click(sel));
const ready = (page) => page.waitForFunction(() => !document.querySelector('#mk').disabled);

async function shot(page, screen) {
  if (!SHOTS) return;
  const dir = `${SHOTS}/${page.device.name.replace(/\s+/g, '-').toLowerCase()}`;
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/${screen}.png` });
}

/* ---------- layout checks ---------- */

// For each control a player needs on this screen: can it be seen, is it on screen sideways,
// is anything lying on top of it, and do all of them fit on one screen without scrolling?
async function check(page, screen, needed) {
  const name = page.device.name;
  const r = await page.evaluate(
    ({ needed, touch }) => {
      const out = { overflowX: document.documentElement.scrollWidth - innerWidth, items: [], small: [], tiny: [] };
      let lo = Infinity,
        hi = -Infinity;
      for (const s of needed) {
        const e = document.querySelector(s);
        if (!e) {
          out.items.push({ s, missing: true });
          continue;
        }
        e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const b = e.getBoundingClientRect();
        const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        out.items.push({
          s,
          offX: b.left < -1 || b.right > innerWidth + 1,
          tall: b.height > innerHeight + 1,
          covered: !(hit && (hit === e || e.contains(hit))),
          hitBy: hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') + (hit.className && typeof hit.className === 'string' ? '.' + hit.className.split(' ')[0] : '') : 'nothing',
        });
        lo = Math.min(lo, b.top + scrollY);
        hi = Math.max(hi, b.bottom + scrollY);
      }
      out.span = Math.round(hi - lo);
      out.vh = innerHeight;
      if (touch) {
        // iPhone zooms the whole page into any text box with type smaller than 16px.
        for (const e of document.querySelectorAll('input[type=text], textarea'))
          if (e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16) out.small.push(e.id || e.tagName);
        // Fingers need targets of about 44 points. Count visible buttons smaller than 32.
        for (const e of document.querySelectorAll('button'))
          if (e.offsetParent) {
            const b = e.getBoundingClientRect();
            if (b.width && (b.width < 32 || b.height < 32)) out.tiny.push((e.id || e.textContent.trim() || e.getAttribute('aria-label') || '?').slice(0, 20) + ` ${Math.round(b.width)}x${Math.round(b.height)}`);
          }
      }
      scrollTo(0, 0);
      return out;
    },
    { needed, touch: page.touch },
  );
  if (r.overflowX > 0) problem(name, `${screen}: page scrolls sideways by ${r.overflowX}px`);
  for (const i of r.items) {
    if (i.missing) problem(name, `${screen}: ${i.s} is missing`);
    else {
      if (i.offX) problem(name, `${screen}: ${i.s} is cut off at the side`);
      if (i.tall) problem(name, `${screen}: ${i.s} is taller than the screen`);
      if (i.covered) problem(name, `${screen}: ${i.s} is covered by ${i.hitBy}`);
    }
  }
  if (r.small.length) problem(name, `${screen}: text boxes under 16px make iPhone zoom in: ${r.small.join(', ')}`);
  if (r.tiny.length) notes.push(`${name} ${screen}: small tap targets: ${[...new Set(r.tiny)].join('; ')}`);
  if (r.span > r.vh) notes.push(`${name} ${screen}: needs scrolling, ${r.span}px of controls on a ${r.vh}px screen`);
  await shot(page, screen);
}

/* ---------- drawing with a mouse or a finger ---------- */

async function stroke(page, points) {
  const box = await page.locator('.view').boundingBox();
  const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
  const steps = [];
  for (let i = 0; i < points.length - 1; i++)
    for (let s = 0; s < 8; s++) {
      const [ax, ay] = at(points[i]),
        [bx, by] = at(points[i + 1]);
      steps.push([ax + ((bx - ax) * s) / 8, ay + ((by - ay) * s) / 8]);
    }
  steps.push(at(points[points.length - 1]));

  const y0 = await page.evaluate(() => scrollY);
  if (!page.touch) {
    await page.mouse.move(...steps[0]);
    await page.mouse.down();
    for (const p of steps.slice(1)) await page.mouse.move(...p);
    await page.mouse.up();
  } else if (page.device.engine === 'chromium') {
    // Real touch input, so the browser decides whether a finger scrolls or draws.
    // Move at finger speed and settle before lifting: an instant stroke reads as a hard flick,
    // and Chrome then swallows the next tap to stop the flick.
    page.cdp ??= await page.context().newCDPSession(page);
    const touch = (type, p) =>
      page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
    await touch('touchStart', steps[0]);
    for (const p of steps.slice(1)) {
      await touch('touchMove', p);
      await page.waitForTimeout(12);
    }
    await page.waitForTimeout(120);
    await touch('touchEnd');
  } else {
    // WebKit has no touch injection here, so send the pointer events a finger would produce.
    await page.evaluate((steps) => {
      const cv = document.querySelector('.view');
      const fire = (type, [x, y]) =>
        cv.dispatchEvent(
          new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 }),
        );
      fire('pointerdown', steps[0]);
      for (const p of steps.slice(1)) fire('pointermove', p);
      fire('pointerup', steps[steps.length - 1]);
    }, steps);
  }
  const y1 = await page.evaluate(() => scrollY);
  if (y1 !== y0) problem(page.device.name, `drawing moved the page (${y0} to ${y1})`);
}

// Pixel colour on the drawing at a spot given as fractions of its width and height.
const colourAt = (page, x, y) =>
  page.evaluate(
    ([x, y]) => [...document.querySelector('.view').getContext('2d').getImageData(Math.round(x * 960), Math.round(y * 600), 1, 1).data],
    [x, y],
  );

async function draw(page) {
  await page.locator('.view').scrollIntoViewIfNeeded();
  await press(page, '[data-c="#e5342b"]');
  await press(page, '[data-t="p"]');
  await press(page, '[data-w="18"]');
  await stroke(page, [[0.2, 0.7], [0.4, 0.3], [0.6, 0.7], [0.2, 0.7]]);
  await press(page, '[data-c="#2f86ff"]');
  await stroke(page, [[0.7, 0.2], [0.85, 0.35], [0.7, 0.5]]);
  const red = await colourAt(page, 0.4, 0.7),
    blue = await colourAt(page, 0.775, 0.275);
  if (!(red[0] > 200 && red[2] < 90)) problem(page.device.name, `first stroke is not red: ${red}`);
  if (!(blue[2] > 200 && blue[0] < 90)) problem(page.device.name, `second stroke is not blue, so the colour tap was lost: ${blue}`);
}

// A palm or second finger lands while the first finger is drawing. Only the first finger's line should count.
// Needs real touch input, so Chromium only.
async function palm(page) {
  const box = await page.locator('.view').boundingBox();
  const at = (x, y, id) => ({ x: box.x + box.width * x, y: box.y + box.height * y, id });
  const send = (type, touchPoints) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const lines = () =>
    page.evaluate(() => {
      for (const k of Object.keys(sessionStorage))
        if (k.startsWith('mm-d')) {
          const v = JSON.parse(sessionStorage.getItem(k));
          if (Array.isArray(v)) return v;
        }
      return [];
    });
  const before = (await lines()).length;
  await send('touchStart', [at(0.1, 0.1, 1)]);
  await page.waitForTimeout(16);
  await send('touchMove', [at(0.13, 0.11, 1)]);
  await send('touchStart', [at(0.13, 0.11, 1), at(0.5, 0.9, 2)]);
  for (let i = 1; i <= 8; i++) {
    await send('touchMove', [at(0.13 + i * 0.02, 0.11 + i * 0.01, 1), at(0.5 + i * 0.02, 0.9, 2)]);
    await page.waitForTimeout(12);
  }
  await send('touchEnd', [at(0.29, 0.19, 1)]);
  await page.waitForTimeout(120);
  await send('touchEnd', []);
  const after = await lines();
  const added = after.slice(before);
  if (added.length !== 1) problem(page.device.name, `a second finger made ${added.length} lines instead of 1`);
  else if (Math.abs(added[0].d[0] - 96) > 10 || Math.abs(added[0].d[1] - 60) > 10)
    problem(page.device.name, `a second finger replaced the first finger's line (it starts at ${added[0].d[0]},${added[0].d[1]})`);
}

/* ---------- one device: every screen on every device ---------- */

async function solo(device) {
  const page = await open(device, SITE);
  const name = device.name;
  try {
    await ready(page);
    await check(page, '1-home', ['#nm', '#mk', '#loc', '#cd', '#jf button']);

    await press(page, '#help');
    await check(page, '2-help', ['#how h2', '#how .btn']);
    await press(page, '#how .btn');

    await press(page, '#loc');
    await check(page, '3-setup', ['#pn0', '#ad', '[data-m="classic"]', '[data-pace="norm"]', '#st']);
    await press(page, '#st');

    await check(page, '4-pass', ['#ok']);
    await press(page, '#ok');
    await check(page, '5-write', ['#tx', '#dn', '#di']);
    await page.fill('#tx', 'A café owner with a snail ☕🐌');
    await press(page, '#dn');

    await press(page, '#ok');
    await page.waitForSelector('.view');
    await check(page, '6-draw', ['.ask', '.view', '#dn', '[data-t="p"]', '[data-t="u"]', '[data-c="#241a3d"]', '[data-w="34"]', '#cl']);
    await draw(page);
    if (page.touch && device.engine === 'chromium') await palm(page);
    await press(page, '#dn');

    await press(page, '#ok');
    await page.waitForSelector('.seen canvas');
    await check(page, '7-guess', ['.seen canvas', '#tx', '#dn']);
    await page.fill('#tx', 'A tent at night');
    await press(page, '#dn');

    await page.waitForSelector('#reveal');
    await check(page, '8-reveal-start', ['.pile', '.feed', '#nx', '#rx']);
    for (let i = 0; i < 12 && (await page.locator('#nx').count()); i++) {
      await press(page, '#nx');
      await page.waitForTimeout(i === 2 ? 4500 : 500);
      if (i === 2) await check(page, '9-reveal-pages', ['.feed', '#nx', '#rx .rx']);
    }
    await check(page, '10-reveal-end', ['.feed', '#ag', '#qu']);
    const words = await page.locator('.feed').innerText().catch(() => '');
    void words;
    console.log(`ok  ${name}`);
  } catch (e) {
    problem(name, 'could not finish one-device play: ' + (process.env.DEBUG ? e.message : e.message.split('\n')[0]));
    await shot(page, 'failed').catch(() => {});
    console.log(`FAIL ${name}`);
  } finally {
    await page.context().close();
  }
}

/* ---------- one online round, three engines, three sizes ---------- */

async function mixed() {
  const pick = (n) => DEVICES.find((d) => d.name === n);
  const host = await open(pick('Desktop Firefox'), SITE);
  await ready(host);
  await host.fill('#nm', 'Fox');
  await press(host, '#mk');
  await host.waitForSelector('.codebox');
  const invite = host.url();

  const phone = await open(pick('iPhone 15'), invite);
  await phone.waitForSelector('.codebox');
  const tab = await open(pick('Android tablet'), SITE);
  await ready(tab);
  await tab.fill('#nm', 'Tab');
  await tab.fill('#cd', invite.slice(-4));
  await press(tab, '#jf button');
  await tab.waitForSelector('.codebox');
  const players = [host, phone, tab];
  await host.waitForFunction(
    () => document.querySelectorAll('.crew li:not([aria-hidden])').length === 3 && !document.querySelector('#st').disabled,
    null,
    { timeout: 15000 },
  );
  for (const p of players) await check(p, 'online-lobby', ['.codebox', '#cp', '#lv']);
  await press(host, '#st');

  const said = { [host.device.name]: "Grandma's ünïcödé bicycle 🚲", [phone.device.name]: 'A whale on a skateboard', [tab.device.name]: '<b>bold</b> & "quotes"' };
  for (let turn = 1; turn <= 3; turn++) {
    for (const p of players)
      await p.waitForFunction(
        (n) => document.querySelector('.pips span')?.textContent.startsWith('Turn ' + n) && document.querySelector('#dn'),
        turn,
        { timeout: 20000 },
      );
    for (const p of players) {
      if (turn === 2) {
        await p.waitForSelector('.view');
        await draw(p);
      } else await p.fill('#tx', turn === 1 ? said[p.device.name] : 'A guess from ' + p.device.engine);
      await press(p, '#dn');
    }
  }
  for (const p of players) await p.waitForSelector('#reveal', { timeout: 20000 });
  for (let i = 0; i < 30 && (await host.locator('#nx').count()); i++) {
    await press(host, '#nx');
    await sleep(i % 4 === 2 ? 4500 : 700);
  }
  for (const p of players) {
    await p.waitForSelector('.pile button:not([disabled])', { timeout: 15000 });
    // Look through every envelope and check what everyone wrote arrived intact.
    let seen = '';
    for (let b = 0; b < 3; b++) {
      await press(p, `.pile [data-b="${b}"]`);
      await p.waitForTimeout(600);
      seen += await p.locator('.feed').innerText();
    }
    for (const text of Object.values(said))
      if (!seen.includes(text)) problem(p.device.name, `online reveal is missing "${text}"`);
    if (await p.locator('.feed b').count()) problem(p.device.name, 'player text became HTML');
    const pics = await p.locator('.feed canvas').count();
    if (!pics) problem(p.device.name, 'online reveal shows no drawings');
  }
  console.log('ok  online round: Firefox desktop + iPhone + Android tablet');
  for (const p of players) await p.context().close();
}

/* ---------- coming back after the connection dropped ---------- */

// The server goes away long enough for the retry delay to grow to several seconds.
// When the player returns to the tab, the game should reconnect at once rather than wait it out.
async function comeBack() {
  const page = await open(DEVICES.find((d) => d.name === 'iPhone 15'), SITE);
  await ready(page);
  const linked = () => page.evaluate(async () => (await muddleNet.use('room'))?.connected() ?? false);
  await stop(server);
  await sleep(9000);
  server = await boot();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
  const t0 = Date.now();
  while (!(await linked()) && Date.now() - t0 < 10000) await sleep(100);
  const took = Date.now() - t0;
  if (!(await linked())) problem('coming back', 'never reconnected');
  else if (took > 1500) problem('coming back', `took ${took}ms to reconnect after returning to the tab`);
  else console.log(`ok  coming back to the tab reconnects in ${took}ms`);
  await page.context().close();
}

/* ---------- run ---------- */

let server = LIVE ? null : await boot();
try {
  for (const d of DEVICES) if (!ONLY || ONLY.some((o) => d.name.toLowerCase().includes(o))) await solo(d);
  if (!ONLY) await mixed().catch((e) => problem('online round', e.message.split('\n')[0]));
  if (!ONLY && !LIVE) await comeBack().catch((e) => problem('coming back', e.message.split('\n')[0]));
} finally {
  for (const b of Object.values(engines)) await (await b).close();
  if (server) await stop(server);
}

if (notes.length) console.log('\nWorth knowing:\n  ' + notes.join('\n  '));
if (problems.length) {
  console.log('\nProblems:\n  ' + problems.join('\n  '));
  process.exitCode = 1;
} else console.log('\nAll devices passed');
assert.ok(true);
