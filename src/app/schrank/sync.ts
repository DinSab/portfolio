import { cache } from "./cache";
import type { State } from "./cache";
import { fresh, type Wardrobe } from "./model";
import { merge, type Manifest } from "./merge";
import type { Photos } from "./store";
import { deviceKey, unlockKeys, type Keys } from "./vault";

const empty: Manifest = { data: fresh, photos: {} };
const header = "X-Drawer-Version";
const same = (a: Manifest, b: Manifest) => JSON.stringify(a) === JSON.stringify(b);
type Files = Map<string, ArrayBuffer>;
type Remote = { base: Manifest; version: string };

export class Unauthorized extends Error {
  constructor() { super("Schlüssel nicht erkannt. Bitte prüfe deine Schlüsseldatei."); }
}
class Changed extends Error {}
function revision(r: Response) {
  const tag = r.headers.get(header);
  if (!tag) throw new Error("Die Version fehlt.");
  return tag;
}

function server(keys: Keys) {
  async function request(photo = "", version = "", body?: ArrayBuffer) {
    if (photo && !/^[0-9a-f]{64}$/.test(photo)) throw new Error("Ungültige Bild-ID.");
    const headers = new Headers({ Authorization: "Bearer " + keys.token });
    if (version && (body || version !== "new")) headers.set(header, version);
    if (body) headers.set("Content-Type", "application/octet-stream");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const r = await fetch("/api/schrank" + (photo ? "?photo=" + photo : ""), {
        headers, body, method: body ? "PUT" : "GET", cache: "no-store", credentials: "omit",
        redirect: "error", signal: controller.signal,
      });
      if (r.status === 401) throw new Unauthorized();
      if (r.status === 409) throw new Changed();
      if (!r.ok && !(!photo && !body && [404, 304].includes(r.status))) throw new Error("Abgleich fehlgeschlagen.");
      return r;
    } finally { clearTimeout(timeout); }
  }
  async function get(known?: Remote): Promise<Remote> {
    const r = await request("", known?.version);
    if (r.status === 304 && known) return { base: known.base, version: known.version };
    if (r.status === 404) {
      // An established wardrobe must never be silently reset when storage is unavailable.
      if (r.headers.get(header) !== "new" || (known && known.version !== "new")) throw new Error("Der gespeicherte Schrank fehlt.");
      return { version: "new", base: empty };
    }
    return { version: revision(r), base: await keys.decode<Manifest>("manifest", await r.arrayBuffer()) };
  }
  async function put(version: string, next: Manifest) {
    return revision(await request("", version, await keys.encode("manifest", next)));
  }
  return { get, put, request };
}

async function batched(ids: string[], work: (id: string) => Promise<void>) {
  for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(work));
}

export async function connect(input?: string) {
  const db = await cache();
  try {
    const key = input === undefined ? db.device : await deviceKey(input);
    if (!key) { db.close(); return null; }
    const keys = await unlockKeys(key);
    const api = server(keys);
    const files: Files = new Map();
    const photos: Photos = new Map();
    let state: State = { current: empty, base: empty, version: "new" };
    let closed = false;
    let first: Remote | undefined;
    // Authenticate before reading legacy data or trusting a new device.
    if (input !== undefined || !db.vault) first = await api.get();
    if (db.vault) {
      state = await keys.decode<State>("cache", db.vault);
      for (const [piece, id] of Object.entries(state.current.photos)) {
        const body = db.files.get(id);
        if (!(body instanceof ArrayBuffer)) throw new Error("Lokales Bild fehlt.");
        files.set(id, body);
        photos.set(piece, await keys.restorePhoto(id, body));
      }
    } else {
      const current: Manifest = { data: db.legacy, photos: {} };
      for (const piece of current.data.pieces) {
        const blob = db.files.get(piece.id);
        if (blob instanceof Blob) {
          const { id, body } = await keys.photo(blob);
          current.photos[piece.id] = id;
          files.set(id, body);
          photos.set(piece.id, blob);
        }
      }
      state = { ...state, current };
    }

    let images = photos;
    async function persist(next: State, nextFiles: Files, nextImages: Photos, remember = true) {
      if (closed) throw new Error("Schrank geschlossen.");
      const vault = await keys.encode("cache", next);
      await db.commit(vault, remember ? key! : null, nextFiles);
      state = next;
      if (files !== nextFiles) {
        files.clear();
        nextFiles.forEach((value, id) => files.set(id, value));
      }
      images = nextImages;
    }
    if (input !== undefined || !db.vault) await persist(state, files, images);

    // Serialize local transactions, while leaving the editor usable during slow uploads.
    let queue = Promise.resolve();
    function serialize(job: () => Promise<void>) {
      const task = queue.then(job);
      queue = task.catch(() => undefined);
      return task;
    }
    function write(data: Wardrobe, changed: Photos = new Map(), replace = false) {
      return serialize(async () => {
        const current: Manifest = { data, photos: {} };
        const nextFiles: Files = new Map(), nextImages: Photos = new Map();
        for (const p of data.pieces) {
          const blob = changed.get(p.id);
          if (blob) {
            const { id, body } = await keys.photo(blob);
            current.photos[p.id] = id;
            nextFiles.set(id, body);
            nextImages.set(p.id, blob);
          } else if (!replace && state.current.photos[p.id]) {
            const id = state.current.photos[p.id];
            current.photos[p.id] = id;
            nextFiles.set(id, files.get(id)!);
            nextImages.set(p.id, images.get(p.id)!);
          }
        }
        await persist({ ...state, current }, nextFiles, nextImages);
      });
    }

    async function reconcile(prefer?: "local" | "remote") {
      await queue;
      const start = state, local = start.current;
      const nextFiles = new Map(files);
      const remote = first ?? await api.get(start);
      first = undefined;
      if (closed || state !== start) return;
      if (remote.version === start.version && same(local, start.base)) return;
      const next = remote.version === start.version ? local : merge(start.base, local, remote.base, prefer);
      const available = new Set(Object.values(remote.base.photos));
      const wanted = new Set(Object.values(next.photos));
      for (const id of nextFiles.keys()) if (!wanted.has(id)) nextFiles.delete(id);

      // Immutable photo objects go first. Only commit a manifest once all referenced files exist.
      await batched([...wanted], async id => {
        if (!nextFiles.has(id)) {
          const r = await api.request(id);
          nextFiles.set(id, await r.arrayBuffer());
        } else if (!available.has(id)) {
          await api.request(id, "", nextFiles.get(id));
        }
      });
      const nextImages: Photos = new Map();
      for (const [piece, id] of Object.entries(next.photos)) {
        const known = local.photos[piece] === id ? images.get(piece) : undefined;
        nextImages.set(piece, known ?? await keys.restorePhoto(id, nextFiles.get(id)!));
      }
      if (closed || state !== start) return;
      const version = same(next, remote.base) ? remote.version : await api.put(remote.version, next);
      await serialize(async () => {
        if (closed) return;
        // If another local edit arrived during PUT, retain it for the next pass.
        if (state !== start) {
          if (same(next, local)) await persist({ ...state, base: next, version }, files, images);
          return;
        }
        await persist({ current: next, base: next, version }, nextFiles, nextImages);
      });
    }
    let running: Promise<void> | undefined;
    async function sync(prefer?: "local" | "remote") {
      if (running) await running;
      for (let tries = 0; tries < 3 && !closed; tries++) {
        try {
          running = reconcile(prefer);
          await running;
          if (same(state.current, state.base)) return;
        } catch (err) {
          if (!(err instanceof Changed) || tries === 2) throw err;
        } finally { running = undefined; }
      }
    }

    function close() { closed = true; db.close(); }
    return {
      get data() { return state.current.data; },
      get photos() { return images; },
      get dirty() { return !same(state.current, state.base); },
      write, sync, close,
      async logout() {
        await serialize(() => persist(state, files, images, false));
        close();
      },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
export type Session = NonNullable<Awaited<ReturnType<typeof connect>>>;
