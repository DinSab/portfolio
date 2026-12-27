export const categories = ["Oberteile", "Hosen", "Jacken", "Schuhe", "Accessoires", "Einteiler", "Röcke"] as const;
export const styles = ["Casual", "Streetwear", "Minimal", "Elegant", "Sportlich", "Vintage"] as const;
export const statuses = ["Verfügbar", "In der Wäsche", "Pausiert"] as const;
export const palette = {
  Schwarz: "#262628", Weiss: "#fdfcf8", Grau: "#969595", Beige: "#d6c4a7",
  Braun: "#734c39", Blau: "#567cb5", Navy: "#273650", Grün: "#3f6c4e",
  Oliv: "#77744b", Rot: "#b32e36", Rosa: "#e3a3bc", Lila: "#9e81c5",
  Gelb: "#ebc253", Orange: "#e17838", Bunt: "conic-gradient(#e8887e, #f8d475, #66ad81, #879bde, #e8887e)",
  Offen: "repeating-linear-gradient(130deg,#fff,#fff 4px,#dddbe4 4px,#dddbe4 5px)",
};
export const colours = Object.keys(palette) as Colour[];
export type Category = (typeof categories)[number];
export type Style = (typeof styles)[number];
export type Direction = Style | "Alle Styles";
export type Status = (typeof statuses)[number];
export type Colour = keyof typeof palette;
export type Piece = {
  id: string;
  name: string;
  category: Category;
  colour: Colour;
  styles: Style[];
  status: Status;
  favourite: boolean;
};
export type Look = { ids: string[]; style: Direction };
export type Wardrobe = { pieces: Piece[]; looks: Look[] };

export function newId() {
  return "p-" + Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
}

function sample(id: string, name: string, category: Category, colour: Colour, tags: Style[], status: Status = "Verfügbar"): Piece {
  return { id, name, category, colour, styles: tags, status, favourite: false };
}

// Legacy IDs and category hints for the local silhouette classifier.
// These references are never included in a personal wardrobe.
export const samples = [
  sample("washed", "Washed Tee", "Oberteile", "Schwarz", ["Streetwear", "Casual", "Vintage"]),
  sample("jeans", "Baggy Jeans", "Hosen", "Blau", ["Streetwear", "Casual", "Vintage"]),
  sample("field", "Field Jacket", "Jacken", "Oliv", ["Casual", "Vintage", "Streetwear"]),
  sample("runner", "Mesh Runner", "Schuhe", "Grau", ["Sportlich", "Streetwear", "Casual"]),
  sample("hoodie", "Burgundy Hoodie", "Oberteile", "Rot", ["Streetwear", "Sportlich", "Casual"], "In der Wäsche"),
  sample("cap", "Vintage Cap", "Accessoires", "Navy", ["Casual", "Streetwear", "Vintage", "Sportlich"]),
  sample("knit", "Cable Knit", "Oberteile", "Beige", ["Minimal", "Elegant", "Casual", "Vintage"]),
  sample("pleats", "Pleated Pants", "Hosen", "Schwarz", ["Elegant", "Minimal", "Streetwear"]),
  sample("retro", "Suede Sneaker", "Schuhe", "Rot", ["Casual", "Streetwear", "Vintage", "Sportlich"]),
  sample("leather", "Leather Bomber", "Jacken", "Braun", ["Vintage", "Casual", "Streetwear"]),
  sample("tee", "Boxy Tee", "Oberteile", "Weiss", ["Minimal", "Casual", "Streetwear", "Sportlich", "Vintage"]),
  sample("shades", "Square Shades", "Accessoires", "Schwarz", ["Minimal", "Elegant", "Casual", "Streetwear"]),
  sample("zip", "Zip Hoodie", "Jacken", "Grau", ["Casual", "Streetwear", "Sportlich"]),
  sample("cargo", "Cargo Pants", "Hosen", "Oliv", ["Streetwear", "Sportlich", "Casual"]),
  sample("polo", "Football Jersey", "Oberteile", "Grün", ["Vintage", "Streetwear", "Sportlich"]),
  sample("court", "Court Sneaker", "Schuhe", "Weiss", ["Minimal", "Casual", "Sportlich"]),
  sample("oxford", "Oxford Shirt", "Oberteile", "Blau", ["Elegant", "Minimal", "Casual"], "In der Wäsche"),
  sample("loafer", "Lederloafer", "Schuhe", "Schwarz", ["Elegant", "Minimal", "Vintage"]),
  sample("redcap", "Washed Cap", "Accessoires", "Rot", ["Casual", "Streetwear", "Sportlich"]),
  sample("chinos", "Wide Chinos", "Hosen", "Beige", ["Elegant", "Casual", "Minimal", "Vintage"]),
  sample("denim", "Denim Jacket", "Jacken", "Navy", ["Vintage", "Streetwear", "Casual"]),
  sample("shorts", "Denim Shorts", "Hosen", "Schwarz", ["Casual", "Streetwear", "Sportlich"]),
  sample("blazer", "Wool Blazer", "Jacken", "Navy", ["Elegant", "Minimal"]),
  sample("bag", "Crossbody Bag", "Accessoires", "Schwarz", ["Casual", "Minimal", "Streetwear", "Sportlich"]),
];

const sampleIds = new Set(samples.map(p => p.id));
export const isSample = (id: string) => sampleIds.has(id);
export const fresh: Wardrobe = { pieces: [], looks: [] };
export function personalOnly(data: Wardrobe): Wardrobe {
  const pieces = data.pieces.filter(p => !isSample(p.id));
  const looks: Look[] = [];
  for (const look of data.looks) {
    const ids = look.ids.filter(id => !isSample(id));
    if (ids.length && !looks.some(l => sameLook(l.ids, ids))) looks.push({ ...look, ids });
  }
  return { pieces, looks };
}
export const directionOptions: Direction[] = ["Alle Styles", ...styles];
export const matches = (piece: Piece, style: Direction) => style === "Alle Styles" || piece.styles.includes(style);
export const usable = (p: Piece) => p.status === "Verfügbar";
export const sameLook = (a: string[], b: string[]) => a.length === b.length && a.every(id => b.includes(id));
export const slot = (piece: Piece) => piece.category === "Röcke" ? "Hosen" : piece.category;
export const conflicts = (a: Piece, b: Piece) =>
  slot(a) === slot(b) ||
  (slot(a) === "Einteiler" && ["Hosen", "Oberteile"].includes(slot(b))) ||
  (slot(b) === "Einteiler" && ["Hosen", "Oberteile"].includes(slot(a)));
