import { categories, colours, isSample, personalOnly, statuses, styles, directionOptions, type Piece, type Wardrobe, type Look } from "./model";

export type Photos = Map<string, Blob>;
type Snapshot = { data: Wardrobe; photos: Photos };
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
