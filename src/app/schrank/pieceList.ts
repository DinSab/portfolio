import { categories, colours, styles, type Piece, type Category, type Colour, type Style } from "./model";

const kindHints: [RegExp, Category][] = [
  [/jacket|jacke|mantel|coat|blazer|parka|windbreaker|bomber|weste|puffer|fleece|zip.?up/i, "Jacken"],
  [/hose|jeans|jorts|pants?|shorts?|trouser|chino|cargo|jogger|sweatpant/i, "Hosen"],
  [/schuh|sneaker|stiefel|boot|runner|loafer|air force|dunk|jordan|samba|campus|gazelle|balance \d|asics|salomon|birkenstock|slipper|slides?|sandale/i, "Schuhe"],
  [/cap\b|mütze|beanie|tasche|bag|brille|gürtel|belt|uhr|kette|schal|hut\b|ring\b|armband|socken/i, "Accessoires"],
  [/kleid|dress|jumpsuit/i, "Einteiler"], [/rock\b|skirt/i, "Röcke"],
];
const colourHints: [RegExp, Colour][] = [
  [/navy|dunkelblau/i, "Navy"], [/oliv|khaki/i, "Oliv"], [/schwarz|black/i, "Schwarz"],
  [/weiss|weiß|white/i, "Weiss"], [/grau|gr[ea]y|silber|anthrazit/i, "Grau"],
  [/beige|creme|cream|sand/i, "Beige"], [/blau|blue|indigo/i, "Blau"],
  [/braun|brown|chocolate/i, "Braun"], [/grün|green/i, "Grün"], [/rot|red\b|bordeaux|burgundy/i, "Rot"],
  [/rosa|pink/i, "Rosa"], [/lila|violett|purple/i, "Lila"], [/gelb|yellow/i, "Gelb"], [/orange/i, "Orange"],
];

function exact<T extends string>(choices: readonly T[], label: string): T {
  const choice = choices.find(c => c.toLowerCase() === label.trim().toLowerCase());
  if (!choice) throw new Error("Unbekannte Angabe „" + label + "“");
  return choice;
}

export type Entry = Omit<Piece, "id">;

export function parseList(input: string): Entry[] {
  const rows = input.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return rows.map((row, i) => {
    try {
      const [rawName, kind, colour, style, ...rest] = row.split("|").map(v => v.trim());
      const name = rawName.replace(/^(?:[-*•]|\d+[.)])\s+/, "").trim();
      if (!name || name.length > 55) throw new Error("Der Name braucht 1 bis 55 Zeichen.");
      if (rest.length) throw new Error("Zu viele Spalten.");
      const tags: Style[] = ["Casual"];
      if (/hoodie|baggy|sneaker|cap\b|oversize|cargo|dunk|air force|jordan/i.test(name)) tags.push("Streetwear");
      if (/anzug|hemd|blazer|loafer|chino/i.test(name)) tags.push("Elegant");
      if (/jogger|training|sport|running|jersey|trikot/i.test(name)) tags.push("Sportlich");
      return {
        name,
        category: kind ? exact(categories, kind) : kindHints.find(([rx]) => rx.test(name))?.[1] ?? "Oberteile",
        colour: colour ? exact(colours, colour) : colourHints.find(([rx]) => rx.test(name))?.[1] ?? "Offen",
        styles: style ? [...new Set(style.split(",").map(s => exact(styles, s)))] : tags,
        status: "Verfügbar", favourite: false,
      };
    } catch (e) {
      throw new Error("Zeile " + (i + 1) + " · " + (e as Error).message);
    }
  });
}
