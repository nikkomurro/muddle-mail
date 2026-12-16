// Browser side of server.js: a tiny live document store, presence and file saving.
// game.js only uses window.muddleNet.use('db' | 'room' | 'downloads').
// If the server cannot be reached, use() gives null and the game offers one-device play only.
(() => {
  const waiting = new Map(); // request id -> { message, resolve, reject, timer }
  const subs = new Map(); // subscription id -> { message, next }
  const peerListeners = new Set();
  const eventListeners = new Map();
  let socket = null;
  let online = false;
  let everOnline = false;
  let failures = 0;
  let nextId = 1;
  let me = '';
  let peers = [];
  let presence = null;
  let listRounds = false;

  let settle;
  const connected = new Promise((resolve) => (settle = resolve));

  const raw = (message) => {
    if (online) socket.send(JSON.stringify(message));
  };

  // Every request sets absolute state, so repeating one after a reconnect is safe.
  function ask(message) {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject({ code: 'unavailable', message: 'The server did not answer' });
      }, 15000);
      const full = { ...message, id };
      waiting.set(id, { message: full, resolve, reject, timer });
      raw(full);
    });
  }

  let retry = 0;
  function connect() {
    let url, ws;
    clearTimeout(retry);
    try {
      url = new URL('ws', location.href);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.hash = url.search = '';
      socket = ws = new WebSocket(url);
    } catch {
      return settle(false);
    }
    ws.onmessage = (e) => ws === socket && receive(JSON.parse(e.data));
    ws.onclose = () => {
      if (ws !== socket) return; // an older socket closing after a newer one took over
      online = false;
      failures++;
      if (!everOnline && failures >= 3) settle(false);
      retry = setTimeout(connect, Math.min(8000, 400 * 2 ** Math.min(failures, 5)) * (0.7 + Math.random() * 0.6));
    };
  }

  // Phones drop connections while another app is open. When the player comes back,
  // reconnect at once instead of waiting out the retry delay.
  const wake = () => {
    if (document.visibilityState === 'hidden' || !socket || socket.readyState <= 1) return;
    online = false;
    failures = 0;
    connect();
  };
  document.addEventListener('visibilitychange', wake);
  addEventListener('pageshow', wake);
  addEventListener('online', wake);

  function receive(m) {
    if (m.t === 'hello') {
      online = everOnline = true;
      failures = 0;
      me = m.peer;
      listRounds = m.list;
      if (presence) raw({ op: 'presence', data: presence });
      for (const s of subs.values()) raw(s.message);
      for (const w of waiting.values()) raw(w.message);
      settle(true);
    } else if (m.t === 'ok' || m.t === 'err') {
      const w = waiting.get(m.id);
      if (!w) return;
      waiting.delete(m.id);
      clearTimeout(w.timer);
      m.t === 'ok' ? w.resolve(m.v) : w.reject({ code: m.code, message: m.code });
    } else if (m.t === 'snap') {
      const s = subs.get(m.sid);
      if (s) s.next(Array.isArray(m.v) ? listSnap(m.v) : docSnap(m.v));
    } else if (m.t === 'peers') {
      peers = m.v.map((p) => ({ ...p, sameTab: p.peer === me }));
      peerListeners.forEach((fn) => fn());
    } else if (m.t === 'event') {
      eventListeners.get(m.topic)?.forEach((fn) => fn({ data: m.data, sameTab: false }));
    }
  }

  const metadata = { fromCache: false };
  const docSnap = (v) => ({ id: v.id, exists: v.exists, data: () => v.data, metadata });
  const listSnap = (v) => ({ docs: v.map(docSnap), size: v.length, empty: !v.length, metadata });

  function subscribe(message, next) {
    const sid = nextId++;
    const full = { ...message, op: 'sub', sid };
    subs.set(sid, { message: full, next });
    raw(full);
    return () => {
      subs.delete(sid);
      raw({ op: 'unsub', sid });
    };
  }

  const doc = (path) => ({
    id: path.split('/').pop(),
    path,
    get: () => ask({ op: 'get', path }).then(docSnap),
    set: (data) => ask({ op: 'set', path, data }),
    update: (data) => ask({ op: 'update', path, data }),
    delete: () => ask({ op: 'delete', path }),
    collection: (name) => collection(`${path}/${name}`),
    onSnapshot: (next) => subscribe({ doc: true, path }, next),
  });
  const collection = (path, where = []) => ({
    path,
    doc: (id) => doc(`${path}/${id}`),
    where: (field, op, value) => collection(path, [...where, [field, op, value]]),
    get: () => ask({ op: 'list', path, where }).then(listSnap),
    onSnapshot: (next) => subscribe({ path, where }, next),
  });

  const room = {
    connected: () => online,
    peers: () => peers,
    async presence(data) {
      presence = { ...presence, ...data };
      raw({ op: 'presence', data: presence });
    },
    onPeers(fn) {
      peerListeners.add(fn);
      fn();
      return () => peerListeners.delete(fn);
    },
    async emit(topic, data) {
      raw({ op: 'emit', topic, data });
    },
    on(topic, fn) {
      if (!eventListeners.has(topic)) eventListeners.set(topic, new Set());
      eventListeners.get(topic).add(fn);
      return () => eventListeners.get(topic).delete(fn);
    },
  };

  const downloads = {
    async save({ filename, data }) {
      // On phones and tablets the share sheet can save to Photos or send to a chat.
      // A download link there often opens a preview page instead.
      if (navigator.canShare && matchMedia('(pointer: coarse)').matches) {
        const file = new File([data], filename, { type: data.type || 'image/png' });
        if (navigator.canShare({ files: [file] }))
          try {
            await navigator.share({ files: [file] });
            return;
          } catch (e) {
            if (e?.name === 'AbortError') throw { code: 'declined' };
            // Otherwise (often too long since the tap), fall back to a download.
          }
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(data);
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    },
  };

  window.muddleNet = {
    async use(name) {
      if (name === 'downloads') return downloads;
      if (!(await connected)) return null;
      return { db: { doc, collection }, room }[name] ?? null;
    },
    listRounds: () => listRounds,
  };
  connect();
})();
