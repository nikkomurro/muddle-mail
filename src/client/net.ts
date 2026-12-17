// The browser side of src/server/server.ts: a small live document store, presence, and saving files.
// The game asks for each part with muddleNet.use('db' | 'room' | 'downloads').
// If the server cannot be reached, use() gives null and the game offers play on one device only.

/** An error from the server, or the server not answering. */
export type NetError = { code: string; message: string };

/**
 * A stored document as it was at one moment. Its data came from other browsers, so it can hold anything:
 * check it before trusting it. Errors in a live view are never reported, so the error callbacks never run.
 */
export type DocSnap = { id: string; exists: boolean; data(): any; metadata: { fromCache: boolean } };
export type ListSnap = { docs: DocSnap[]; size: number; empty: boolean; metadata: { fromCache: boolean } };
type Stop = () => void;

export type DocRef = {
  id: string;
  path: string;
  get(): Promise<DocSnap>;
  set(data: object): Promise<unknown>;
  update(data: object): Promise<unknown>;
  delete(): Promise<unknown>;
  collection(name: string): CollectionRef;
  /** Calls next now and after every change, until stopped. */
  onSnapshot(next: (s: DocSnap) => void, error?: (e: NetError) => void): Stop;
};
export type CollectionRef = {
  path: string;
  doc(id: string): DocRef;
  where(field: string, op: '==', value: unknown): CollectionRef;
  get(): Promise<ListSnap>;
  onSnapshot(next: (s: ListSnap) => void, error?: (e: NetError) => void): Stop;
};
export type Db = { doc(path: string): DocRef; collection(path: string): CollectionRef };

/** What each browser tells the others: the round it is in and the player using it. */
export type Presence = { in?: string | null; pid?: string | null };
export type Peer = { peer: string; presence: Presence; sameTab: boolean };
export type NetRoom = {
  connected(): boolean;
  /** Everyone connected that this browser may see, itself included. */
  peers(): Peer[];
  presence(data: Presence): Promise<void>;
  onPeers(fn: () => void, error?: () => void): Stop;
  emit(topic: string, data: unknown): Promise<void>;
  on(topic: string, fn: (m: { data: any; sameTab: boolean }) => void, error?: () => void): Stop;
};
export type Downloads = { save(file: { filename: string; data: Blob }): Promise<void> };

type Message = Record<string, unknown>;
type Waiting = { message: Message; resolve: (v: unknown) => void; reject: (e: NetError) => void; timer: number };

const waiting = new Map<number, Waiting>(); // request id -> what to do with the answer
const subs = new Map<number, { message: Message; next: (s: any) => void }>(); // subscription id -> live view
const peerListeners = new Set<() => void>();
const eventListeners = new Map<string, Set<(m: { data: any; sameTab: boolean }) => void>>();
let socket: WebSocket | null = null;
let online = false;
let everOnline = false;
let failures = 0;
let nextId = 1;
let me = '';
let peers: Peer[] = [];
let presence: Presence | null = null;
let listRounds = false;

let settle!: (ok: boolean) => void;
const connected = new Promise<boolean>((resolve) => (settle = resolve));

const raw = (message: Message) => {
  if (online) socket!.send(JSON.stringify(message));
};

// Every request sets absolute state, so repeating one after a reconnect is safe.
function ask(message: Message) {
  return new Promise<any>((resolve, reject) => {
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
  let url: URL, ws: WebSocket;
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

function receive(m: any) {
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
    peers = m.v.map((p: Peer) => ({ ...p, sameTab: p.peer === me }));
    peerListeners.forEach((fn) => fn());
  } else if (m.t === 'event') {
    eventListeners.get(m.topic)?.forEach((fn) => fn({ data: m.data, sameTab: false }));
  }
}

const metadata = { fromCache: false };
const docSnap = (v: { id: string; exists: boolean; data: unknown }): DocSnap => ({
  id: v.id,
  exists: v.exists,
  data: () => v.data,
  metadata,
});
const listSnap = (v: { id: string; exists: boolean; data: unknown }[]): ListSnap => ({
  docs: v.map(docSnap),
  size: v.length,
  empty: !v.length,
  metadata,
});

function subscribe(message: Message, next: (s: any) => void): Stop {
  const sid = nextId++;
  const full = { ...message, op: 'sub', sid };
  subs.set(sid, { message: full, next });
  raw(full);
  return () => {
    subs.delete(sid);
    raw({ op: 'unsub', sid });
  };
}

const doc = (path: string): DocRef => ({
  id: path.split('/').pop()!,
  path,
  get: () => ask({ op: 'get', path }).then(docSnap),
  set: (data) => ask({ op: 'set', path, data }),
  update: (data) => ask({ op: 'update', path, data }),
  delete: () => ask({ op: 'delete', path }),
  collection: (name) => collection(`${path}/${name}`),
  onSnapshot: (next) => subscribe({ doc: true, path }, next),
});
const collection = (path: string, where: [string, string, unknown][] = []): CollectionRef => ({
  path,
  doc: (id) => doc(`${path}/${id}`),
  where: (field, op, value) => collection(path, [...where, [field, op, value]]),
  get: () => ask({ op: 'list', path, where }).then(listSnap),
  onSnapshot: (next) => subscribe({ path, where }, next),
});

const room: NetRoom = {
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
    eventListeners.get(topic)!.add(fn);
    return () => eventListeners.get(topic)!.delete(fn);
  },
};

const downloads: Downloads = {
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
          if ((e as Error | null)?.name === 'AbortError') throw { code: 'declined' };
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

type Parts = { db: Db; room: NetRoom; downloads: Downloads };

export const muddleNet = {
  /** One part of the network, or null if the server could not be reached. Saving files always works. */
  async use<K extends keyof Parts>(name: K): Promise<Parts[K] | null> {
    if (name === 'downloads') return downloads as Parts[K];
    if (!(await connected)) return null;
    return ({ db: { doc, collection }, room } as Partial<Parts>)[name] ?? null;
  },
  /** Whether this server shows everyone's open rounds on the home screen. */
  listRounds: () => listRounds,
};

declare global {
  interface Window {
    /** The same object, for tests that drive the page. */
    muddleNet: typeof muddleNet;
  }
}

/** Starts connecting to the server. Call once, before the game asks for anything. */
export function startNet() {
  document.addEventListener('visibilitychange', wake);
  addEventListener('pageshow', wake);
  addEventListener('online', wake);
  window.muddleNet = muddleNet;
  connect();
}
