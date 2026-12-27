import { type Direction, type Piece, conflicts, matches, sameLook, slot, usable } from "./model";

type Options = {
  pieces: Piece[];
  style: Direction;
  pins?: string[];
  previous?: string[];
  saved?: string[][];
  avoid?: string;
  random?: () => number;
};

const neutrals = new Set(["Schwarz", "Grau", "Weiss", "Beige", "Navy"]);
const family = { Blau: "cool", Grün: "cool", Lila: "cool", Oliv: "earth", Braun: "earth", Rot: "warm", Rosa: "warm", Orange: "warm", Gelb: "warm" };
function harmony(a: Piece, b: Piece) {
  if (a.colour === "Offen" || b.colour === "Offen") return 0.65;
  if (a.colour === b.colour) return 0.75;
  if (neutrals.has(a.colour) || neutrals.has(b.colour)) return 1;
  if (family[a.colour as keyof typeof family] === family[b.colour as keyof typeof family]) return 0.85;
  if ([a.colour, b.colour].includes("Blau") && [a.colour, b.colour].some(c => ["Braun", "Oliv"].includes(c))) return 0.95;
  return 0.15;
}

function overlap(a: Piece, b: Piece) {
  const shared = a.styles.filter(s => b.styles.includes(s)).length;
  return shared / Math.sqrt(a.styles.length * b.styles.length);
}

// Learn a local preference from complete saved looks. Similar colours and styles
// in corresponding slots also carry over to pieces the user has never worn.
function similarity(candidate: Piece[], example: Piece[]) {
  let score = 0;
  for (const p of candidate) {
    const q = example.find(x => slot(x) === slot(p));
    if (q) score += q.id === p.id ? 1 : 0.4 * Number(q.colour === p.colour) + 0.45 * overlap(p, q);
  }
  return score / Math.max(candidate.length, example.length);
}

export function affinity(candidate: Piece[], examples: Piece[][]) {
  const nearest = [0, 0, 0];
  for (const example of examples) {
    const s = similarity(candidate, example);
    if (s > nearest[2]) {
      nearest[2] = s;
      nearest.sort((a, b) => b - a);
    }
  }
  return nearest[0] * 0.6 + nearest[1] * 0.25 + nearest[2] * 0.15;
}

function score(items: Piece[], examples: Piece[][]) {
  let pairs = 0, sum = 0;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      pairs++;
      sum += harmony(items[i], items[j]) + overlap(items[i], items[j]);
    }
  }
  return sum / Math.max(1, pairs) + affinity(items, examples) * 1.75
    + items.filter(p => p.favourite).length * 0.23;
}

export function compatibleItems(pieces: Piece[], style: Direction) {
  const valid: Piece[] = [];
  for (const p of pieces) {
    if (usable(p) && matches(p, style) && !valid.some(q => conflicts(p, q))) valid.push(p);
  }
  return valid;
}

export function mix({ pieces, style, pins = [], previous = [], saved = [], avoid, random = Math.random }: Options) {
  const available = pieces.filter(p => usable(p) && matches(p, style));
  const fixed = compatibleItems(available.filter(p => pins.includes(p.id)), style);
  const pool = available.filter(p => !fixed.some(f => conflicts(p, f)));
  const byId = new Map(pieces.map(p => [p.id, p]));
  const examples = saved.slice(0, 50).map(ids => ids.map(id => byId.get(id)).filter((p): p is Piece => !!p));
  const groups = new Map<string, Piece[]>();
  for (const p of pool) {
    const key = slot(p);
    const group = groups.get(key) ?? [];
    group.push(p);
    groups.set(key, group);
  }

  let best: string[] = [];
  let high = -Infinity;
  // Bounded sampling avoids a Cartesian product in large wardrobes. Cycling
  // through each group guarantees alternatives even with deterministic RNG.
  const seen = new Set<string>();
  const count = Math.min(320, Math.max(24, pool.length * 8));
  for (let round = 0; round < count; round++) {
    const items = [...fixed];
    const onePiece = groups.has("Einteiler") &&
      ((!groups.has("Oberteile") || !groups.has("Hosen")) || round % 3 === 1);
    const slots = onePiece ? ["Einteiler"] : ["Oberteile", "Hosen"];
    for (const key of [...slots, "Schuhe", "Jacken", "Accessoires"]) {
      const choices = groups.get(key);
      if (!choices?.length) continue;
      const choice = round % 2 === 0 ? Math.floor(round / 2) % choices.length : Math.floor(random() * choices.length);
      items.push(choices[choice]);
    }
    const ids = items.map(p => p.id);
    const key = ids.join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    const repeats = ids.filter(id => previous.includes(id) && !pins.includes(id)).length;
    const rank = score(items, examples) + random() * 0.55 - repeats * 0.47
      - (sameLook(previous, ids) ? 10 : 0) - (avoid && ids.includes(avoid) ? 20 : 0)
      - (saved.some(s => sameLook(s, ids)) ? 0.75 : 0);
    if (rank > high) {
      high = rank;
      best = ids;
    }
  }
  return best;
}

export function missing(items: Piece[]) {
  const needed: string[] = [];
  const has = (s: string) => items.some(p => slot(p) === s);
  if (!has("Einteiler")) {
    if (!has("Oberteile")) needed.push("ein Oberteil");
    if (!has("Hosen")) needed.push("eine Hose oder einen Rock");
  }
  if (!has("Schuhe")) needed.push("Schuhe");
  return needed;
}
