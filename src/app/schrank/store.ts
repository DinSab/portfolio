import { categories, colours, fresh, isSample, personalOnly, statuses, styles, directionOptions, type Piece, type Wardrobe, type Look } from "./model";

export type Photos = Map<string, Blob>;
type Snapshot = { data: Wardrobe; photos: Photos };
const dbName = "din-drawer-v1";

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("state");
      request.result.createObjectStore("photos");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function loadWardrobe() {
  const db = await open();
  const snapshot = await new Promise<Snapshot & { revision: number }>((resolve, reject) => {
    const tx = db.transaction(["state", "photos"]);
    const state = tx.objectStore("state").get("wardrobe");
    const keys = tx.objectStore("photos").getAllKeys();
    const blobs = tx.objectStore("photos").getAll();
    tx.oncomplete = () => resolve({
      data: state.result ? personalOnly(state.result.data) : fresh,
      revision: state.result?.revision ?? 0,
      photos: new Map(keys.result.map((key, i) => [String(key), blobs.result[i]])),
    });
    tx.onabort = () => reject(tx.error);
  });
  let revision = snapshot.revision;
  let writeError: Error | undefined;
  // IDB serialises read-write transactions. Check the previous revision inside
  // the same transaction to avoid overwriting edits made in another tab.
  function write(data: Wardrobe, changed: Photos = new Map(), replace = false) {
    return new Promise<void>((resolve, reject) => {
      if (writeError) return reject(writeError);
      const tx = db.transaction(["state", "photos"], "readwrite");
      const state = tx.objectStore("state");
      const photos = tx.objectStore("photos");
      const previous = state.get("wardrobe");
      previous.onsuccess = () => {
        if (writeError || (previous.result?.revision ?? 0) !== revision) {
          writeError ??= new Error("In einem anderen Tab wurde etwas geändert. Lade die Seite neu.");
          tx.abort();
          return;
        }
        if (replace) photos.clear();
        else for (const old of previous.result?.data.pieces ?? []) {
          if (!isSample(old.id) && !data.pieces.some(p => p.id === old.id)) photos.delete(old.id);
        }
        changed.forEach((blob, id) => photos.put(blob, id));
        state.put({ data, revision: revision + 1 }, "wardrobe");
      };
      tx.oncomplete = () => { revision++; resolve(); };
      tx.onabort = () => {
        writeError ??= new Error("Der lokale Speicher ist voll oder gesperrt.");
        reject(writeError);
      };
    });
  }
  return { ...snapshot, write, close: () => db.close() };
}

function asURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function downloadBackup(data: Wardrobe, photos: Photos) {
  const encoded: Record<string, string> = {};
  for (const [id, image] of photos) encoded[id] = await asURL(image);
  const withoutPhoto = data.pieces.filter(p => !photos.has(p.id)).map(p => p.id);
  const file = new Blob([JSON.stringify({ version: 2, data, photos: encoded, withoutPhoto })], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "Drawer-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

const isPersonalId = (s: unknown) => typeof s === "string" && /^p-[\da-f-]{8,48}$/.test(s);

function validPiece(p: Piece) {
  return !!p && (isSample(p.id) || isPersonalId(p.id))
    && typeof p.name === "string" && p.name.trim() && p.name.length <= 55
    && categories.includes(p.category) && statuses.includes(p.status) && colours.includes(p.colour)
    && Array.isArray(p.styles) && p.styles.length > 0 && p.styles.every(s => styles.includes(s))
    && typeof p.favourite === "boolean";
}

export async function readBackup(file: File): Promise<Snapshot> {
  const input = JSON.parse(await file.text());
  const data = input?.data as Wardrobe;
  if (![1, 2].includes(input?.version) || !Array.isArray(data?.pieces)
    || !Array.isArray(data.looks) || !data.pieces.every(validPiece)) throw new Error("Ungültiges Backup");
  const ids = new Set(data.pieces.map(p => p.id));
  const validLook = (l: Look) => l && directionOptions.includes(l.style) && Array.isArray(l.ids)
    && l.ids.length > 0 && l.ids.length <= 5 && new Set(l.ids).size === l.ids.length
    && l.ids.every(id => ids.has(id));
  if (ids.size !== data.pieces.length || !data.looks.every(validLook)) throw new Error("Ungültige Looks");
  const photos: Photos = new Map();
  const unpictured = new Set(input.version === 2 ? input.withoutPhoto : []);
  for (const p of data.pieces) {
    if (isSample(p.id)) continue;
    const source = input.photos[p.id];
    if (unpictured.has(p.id) && !source) continue;
    if (typeof source !== "string" || !/^data:image\/(webp|png|jpeg);base64,/.test(source)) throw new Error("Ungültiges Foto");
    const bytes = atob(source.slice(source.indexOf(",") + 1));
    const blob = new Blob([Uint8Array.from(bytes, c => c.charCodeAt(0))], { type: source.slice(5, source.indexOf(";")) });
    const check = await createImageBitmap(blob);
    check.close();
    photos.set(p.id, blob);
  }
  return { data: personalOnly(data), photos };
}
