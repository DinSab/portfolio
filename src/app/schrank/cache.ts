import { fresh, personalOnly, type Wardrobe } from "./model";
import type { Manifest } from "./merge";

export type State = { current: Manifest; base: Manifest; version: string };
export type Archive = { revision: number; vault?: ArrayBuffer; data?: Wardrobe };

export class StaleTab extends Error {
  constructor() { super("Dieser Browser hat eine neuere Version. Bitte lade die Seite neu."); }
}

export async function cache() {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("din-drawer-v1", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("state");
      request.result.createObjectStore("photos");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

  const { saved, device, files } = await new Promise<{
    saved?: Archive; device?: CryptoKey; files: Map<string, Blob | ArrayBuffer>;
  }>((resolve, reject) => {
    const tx = db.transaction(["state", "photos"]);
    const state = tx.objectStore("state");
    const saved = state.get("wardrobe"), device = state.get("device");
    const photos = tx.objectStore("photos");
    const ids = photos.getAllKeys(), contents = photos.getAll();
    tx.oncomplete = () => resolve({
      saved: saved.result, device: device.result,
      files: new Map(ids.result.map((id, i) => [String(id), contents.result[i]])),
    });
    tx.onabort = () => reject(tx.error);
  });

  let revision = saved?.revision ?? 0;
  // A migration replaces the old plaintext record and photos in one transaction.
  // Aborting it (e.g. on insufficient storage) keeps the previous local copy intact.
  function commit(vault: ArrayBuffer, key: CryptoKey | null, images: Map<string, ArrayBuffer>) {
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["state", "photos"], "readwrite");
      const state = tx.objectStore("state"), photos = tx.objectStore("photos");
      const previous = state.get("wardrobe");
      previous.onsuccess = () => {
        if ((previous.result?.revision ?? 0) !== revision) {
          tx.abort();
          return;
        }
        if (key) state.put(key, "device");
        else state.delete("device");
        state.put({ revision: revision + 1, vault }, "wardrobe");
        for (const id of files.keys()) if (!images.has(id)) photos.delete(id);
        for (const [id, bytes] of images) if (files.get(id) !== bytes) photos.put(bytes, id);
      };
      tx.oncomplete = () => {
        revision++;
        files.clear();
        images.forEach((bytes, id) => files.set(id, bytes));
        resolve();
      };
      tx.onabort = () => reject(tx.error ?? new StaleTab());
    });
  }

  return {
    device, vault: saved?.vault, legacy: saved?.data ? personalOnly(saved.data) : fresh,
    files, commit, close: () => db.close(),
  };
}
