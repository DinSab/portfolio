import type { Look, Piece, Wardrobe } from "./model";

export type Manifest = { data: Wardrobe; photos: Record<string, string> };
export class MergeConflict extends Error {
  constructor() {
    super("Auf beiden Geräten wurde dasselbe Piece oder Outfit unterschiedlich geändert.");
    this.name = "MergeConflict";
  }
}

function index({ data, photos }: Manifest) {
  // As in sameLook(), the identity of a saved outfit ignores the order of its pieces.
  return {
    pieces: new Map(data.pieces.map(p => [p.id, { ...p, photo: photos[p.id] as string | undefined }])),
    looks: new Map(data.looks.map(l => [[...l.ids].sort().join("|"), l])),
  };
}

function order<T>(local: Map<string, T>, remote: Map<string, T>) {
  // Keep the server's order, prepending new local items.
  return [...Array.from(local.keys()).filter(id => !remote.has(id)), ...remote.keys()];
}

const fields = ["name", "category", "colour", "styles", "status", "favourite", "photo"] as const;
const equal = (a: unknown, b: unknown) => a === b || (Array.isArray(a) && Array.isArray(b)
  && a.length === b.length && a.every(style => b.includes(style)));

export function merge(base: Manifest, local: Manifest, remote: Manifest, prefer?: "local" | "remote"): Manifest {
  const start = index(base), here = index(local), there = index(remote);
  const pieces: Piece[] = [], photos: Manifest["photos"] = {}, looks: Look[] = [];

  function conflict<T>(left: T, right: T): T {
    if (!prefer) throw new MergeConflict();
    return prefer === "local" ? left : right;
  }
  function choose<T>(before: T | undefined, left: T, right: T): T {
    if (equal(left, right) || equal(left, before)) return right;
    if (equal(right, before)) return left;
    return conflict(left, right);
  }

  // Deleting a piece also deletes its looks. Protect newly saved looks on the other device.
  const changedLooks = new Set([...here.looks, ...there.looks].flatMap(([key, look]) =>
    start.looks.get(key)?.style === look.style ? [] : look.ids));

  for (const id of order(here.pieces, there.pieces)) {
    const before = start.pieces.get(id), left = here.pieces.get(id), right = there.pieces.get(id);
    let item = left ?? right!;
    if (left && right) {
      item = { ...right };
      function update<K extends typeof fields[number]>(key: K) {
        item[key] = choose(before?.[key], left![key], right![key]);
      }
      fields.forEach(update);
    } else if (before) {
      if (!changedLooks.has(id) && fields.every(key => equal(item[key], before[key]))) continue;
      if (!conflict(left, right)) continue;
    }
    const { photo, ...piece } = item;
    pieces.push(piece);
    if (photo !== undefined) photos[id] = photo;
  }

  const kept = new Set(pieces.map(p => p.id));
  for (const key of order(here.looks, there.looks)) {
    const before = start.looks.get(key);
    const ids = (there.looks.get(key) ?? here.looks.get(key)!).ids;
    if (ids.some(id => !kept.has(id))) continue;
    // Ignore a cascading deletion when the user resolved the conflict by keeping the piece.
    const styleAt = (side: typeof here) => ids.some(id => !side.pieces.has(id))
      ? before?.style : side.looks.get(key)?.style;
    const style = choose(before?.style, styleAt(here), styleAt(there));
    if (style) looks.push({ ids, style });
  }

  return { data: { pieces, looks }, photos };
}
