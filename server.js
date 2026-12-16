// Muddle Mail server: serves the files in /public and keeps live rounds in memory.
// Run ONE instance. Rounds live in this process, so a restart ends any game in progress.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 3000;
// Set LIST_ROUNDS=on to show every open round on the home page. Leave it off on a public site.
const LIST_ROUNDS = process.env.LIST_ROUNDS === 'on';
const ROOM_IDLE_MS = (Number(process.env.ROOM_IDLE_HOURS) || 6) * 3600_000;
const MAX_BYTES = (Number(process.env.MAX_MEMORY_MB) || 200) * 1024 * 1024;
const MAX_DOC_BYTES = 300_000;
const MAX_DOCS_PER_ROOM = 2000;

/* ---------- static files ---------- */

const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/net.js': ['net.js', 'text/javascript; charset=utf-8'],
  '/game.js': ['game.js', 'text/javascript; charset=utf-8'],
};
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  'img-src data: blob:',
  "connect-src 'self' ws: wss:",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const server = http.createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/healthz') return res.writeHead(200).end('ok');
  const file = FILES[path];
  if (!file || !['GET', 'HEAD'].includes(req.method)) return res.writeHead(404).end('Not found');
  try {
    const body = await readFile(new URL('./public/' + file[0], import.meta.url));
    res.writeHead(200, {
      'Content-Type': file[1],
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
      'Content-Security-Policy': CSP,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(500).end('Could not read file');
  }
});

/* ---------- store: rooms/CODE and rooms/CODE/{players,turns,pages}/ID ---------- */

const DOC = /^rooms\/([A-Z]{4})(?:\/(?:players|turns|pages)\/[\w-]{1,60})?$/;
const COLLECTION = /^rooms(?:\/([A-Z]{4})\/(?:players|turns|pages))?$/;
const store = new Map(); // collection path -> Map(id -> { data, size })
const touched = new Map(); // room code -> last activity
let bytes = 0;

const split = (path) => {
  const at = path.lastIndexOf('/');
  return [path.slice(0, at), path.slice(at + 1)];
};
const read = (path) => {
  const [col, id] = split(path);
  return store.get(col)?.get(id);
};
const docView = (path) => {
  const doc = read(path);
  return { id: split(path)[1], exists: !!doc, data: doc?.data };
};
const matches = (data, where) =>
  where.every(([field, op, value]) =>
    op === '==' ? data[field] === value : op === '<' ? data[field] < value : false,
  );
const listView = (col, where) =>
  [...(store.get(col) ?? [])]
    .filter(([, doc]) => matches(doc.data, where))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, doc]) => ({ id, exists: true, data: doc.data }));

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
function merge(into, from) {
  const out = { ...into };
  for (const key of Object.keys(from)) {
    if (UNSAFE.has(key)) continue;
    out[key] = isObject(from[key]) && isObject(out[key]) ? merge(out[key], from[key]) : from[key];
  }
  return out;
}

function put(path, data) {
  const size = Buffer.byteLength(JSON.stringify(data));
  if (size > MAX_DOC_BYTES) throw 'invalid_argument';
  const [col, id] = split(path);
  const docs = store.get(col) ?? new Map();
  const before = docs.get(id)?.size ?? 0;
  if (bytes - before + size > MAX_BYTES) throw 'quota_exceeded';
  if (!before && docs.size >= MAX_DOCS_PER_ROOM) throw 'quota_exceeded';
  docs.set(id, { data, size });
  store.set(col, docs);
  bytes += size - before;
  touched.set(DOC.exec(path)[1], Date.now());
  changed(path);
}

function remove(path) {
  const [col, id] = split(path);
  const doc = read(path);
  if (!doc) return;
  store.get(col).delete(id);
  bytes -= doc.size;
  if (!store.get(col).size) store.delete(col);
  changed(path);
  if (col === 'rooms') {
    for (const sub of ['players', 'turns', 'pages'])
      for (const key of [...(store.get(`${path}/${sub}`)?.keys() ?? [])]) remove(`${path}/${sub}/${key}`);
    touched.delete(id);
  }
}

setInterval(() => {
  for (const [code, at] of touched) if (Date.now() - at > ROOM_IDLE_MS) remove('rooms/' + code);
}, 60_000).unref();

/* ---------- sockets ---------- */

const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_DOC_BYTES + 2000 });
const clients = new Set();
let nextPeer = 1;

server.on('upgrade', (req, socket, head) => {
  if (!req.url.split('?')[0].endsWith('/ws')) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
});

const send = (client, message) => {
  if (client.ws.readyState === 1) client.ws.send(JSON.stringify(message));
};
const snapshot = (client, sid, sub) =>
  send(client, { t: 'snap', sid, v: sub.doc ? docView(sub.path) : listView(sub.path, sub.where) });

function changed(path) {
  const [col] = split(path);
  for (const client of clients)
    for (const [sid, sub] of client.subs)
      if (sub.doc ? sub.path === path : sub.path === col) snapshot(client, sid, sub);
}

// People only ever see presence from their own round, unless open rounds are listed publicly.
let peersQueued = false;
function peersChanged() {
  if (peersQueued) return;
  peersQueued = true;
  setTimeout(() => {
    peersQueued = false;
    const all = [...clients].map((c) => ({ peer: c.peer, presence: c.presence }));
    for (const client of clients) {
      const room = client.presence.in;
      const visible = all.filter(
        (p) => p.peer === client.peer || LIST_ROUNDS || (room && p.presence.in === room),
      );
      send(client, { t: 'peers', v: visible });
    }
  }, 60);
}

const cleanWhere = (where) => {
  if (!Array.isArray(where) || where.length > 4) throw 'invalid_argument';
  return where.map((w) => {
    if (!Array.isArray(w) || w.length !== 3) throw 'invalid_argument';
    return w;
  });
};
const listAllowed = (path) => path !== 'rooms' || LIST_ROUNDS;

function handle(client, m) {
  const needDoc = () => {
    if (typeof m.path !== 'string' || !DOC.test(m.path)) throw 'invalid_argument';
  };
  const needCollection = () => {
    if (typeof m.path !== 'string' || !COLLECTION.test(m.path) || !listAllowed(m.path))
      throw 'invalid_argument';
  };
  switch (m.op) {
    case 'get':
      needDoc();
      return docView(m.path);
    case 'list':
      needCollection();
      return listView(m.path, cleanWhere(m.where));
    case 'set':
      needDoc();
      if (!isObject(m.data)) throw 'invalid_argument';
      // Anything under a round needs that round to exist, so closed rounds cannot fill up again.
      if (m.path.length > 10 && !read(m.path.slice(0, 10))) throw 'invalid_argument';
      return void put(m.path, merge({}, m.data));
    case 'update':
      needDoc();
      if (!isObject(m.data) || !read(m.path)) throw 'invalid_argument';
      return void put(m.path, merge(read(m.path).data, m.data));
    case 'delete':
      needDoc();
      return void remove(m.path);
    case 'sub': {
      if (client.subs.size >= 32 || typeof m.sid !== 'number') throw 'resource_exhausted';
      if (m.doc) needDoc();
      else needCollection();
      const sub = { doc: !!m.doc, path: m.path, where: m.doc ? [] : cleanWhere(m.where) };
      client.subs.set(m.sid, sub);
      return void snapshot(client, m.sid, sub);
    }
    case 'unsub':
      return void client.subs.delete(m.sid);
    case 'presence': {
      const { in: room, pid } = m.data ?? {};
      client.presence = {
        in: typeof room === 'string' ? room.slice(0, 4) : null,
        pid: typeof pid === 'string' ? pid.slice(0, 40) : null,
      };
      return void peersChanged();
    }
    case 'emit': {
      const room = client.presence.in;
      if (!room || m.topic !== 'ink' || !isObject(m.data)) throw 'invalid_argument';
      const { i, x, y, a } = m.data;
      const data = { code: room, i: Number(i), x: Number(x), y: Number(y), a: Number(a) };
      for (const other of clients)
        if (other !== client && other.presence.in === room) send(other, { t: 'event', topic: 'ink', data });
      return;
    }
    default:
      throw 'invalid_argument';
  }
}

wss.on('connection', (ws) => {
  const client = {
    ws,
    peer: 'p' + nextPeer++,
    presence: {},
    subs: new Map(),
    alive: true,
    budget: 120,
    at: Date.now(),
  };
  clients.add(client);
  send(client, { t: 'hello', peer: client.peer, list: LIST_ROUNDS });
  peersChanged();

  ws.on('pong', () => (client.alive = true));
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    clients.delete(client);
    peersChanged();
  });
  ws.on('message', (raw) => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!isObject(m)) return;
    // Up to 120 messages in a burst, then 40 a second.
    const now = Date.now();
    client.budget = Math.min(120, client.budget + ((now - client.at) / 1000) * 40);
    client.at = now;
    if (client.budget < 1) return send(client, { t: 'err', id: m.id, code: 'resource_exhausted' });
    client.budget -= 1;
    try {
      send(client, { t: 'ok', id: m.id, v: handle(client, m) });
    } catch (e) {
      if (typeof e !== 'string') console.error(e);
      send(client, { t: 'err', id: m.id, code: typeof e === 'string' ? e : 'unavailable' });
    }
  });
});

setInterval(() => {
  for (const client of clients) {
    if (!client.alive) client.ws.terminate();
    else {
      client.alive = false;
      client.ws.ping();
    }
  }
}, 15_000).unref();

for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    for (const client of clients) client.ws.close(1001);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  });

server.listen(PORT, () => console.log(`Muddle Mail is running on http://localhost:${PORT}`));
