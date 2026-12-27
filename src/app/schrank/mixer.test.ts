import { categories, conflicts, directionOptions, matches, samples, sameLook, usable, type Piece } from "./model";
import { affinity, compatibleItems, missing, mix } from "./mixer";

const pick = (...ids: string[]) => ids.map(id => samples.find(p => p.id === id)!);
const random = () => .37;

describe("Drawer mixer", () => {
  it("rechecks edited categories, availability and tags before reusing saved looks", () => {
    const pieces = pick("tee", "jeans", "hoodie", "blazer", "runner");
    pieces[1] = { ...pieces[1], category: "Oberteile" };
    expect(compatibleItems(pieces, "Streetwear").map(p => p.id)).toEqual(["tee", "runner"]);
    expect(compatibleItems(pick("hoodie", "oxford"), "Alle Styles")).toEqual([]);
  });

  it.each(directionOptions)("only includes available pieces in %s and fills the basic slots", style => {
    const result = pick(...mix({ pieces: samples, style, random }));
    expect(missing(result)).toEqual([]);
    expect(result.every(p => usable(p) && matches(p, style))).toBe(true);
    expect(result.some(p => result.some(q => p !== q && conflicts(p, q)))).toBe(false);
  });

  it("keeps pins and replaces an individual piece when an alternative exists", () => {
    const pins = ["jeans", "runner", "leather", "cap"];
    const previous = [...pins, "tee"];
    const result = mix({ pieces: samples, pins, style: "Alle Styles", previous, avoid: "tee", random });
    expect(result).toEqual(expect.arrayContaining(pins));
    expect(result).not.toContain("tee");
    expect(missing(pick(...result))).toEqual([]);
  });

  it("never revives a pinned or saved piece that is in the wash or paused", () => {
    const pieces = samples.map<Piece>(p => p.id === "jeans" ? { ...p, status: "Pausiert" } : p);
    const blocked = ["jeans", "hoodie"];
    const result = mix({ pieces, style: "Alle Styles", pins: blocked, saved: [blocked], random });
    expect(result.filter(id => blocked.includes(id))).toEqual([]);
  });

  it("does not backfill empty slots or an empty style from the demo", () => {
    const pieces = pick("knit");
    expect(mix({ pieces, style: "Streetwear", random })).toEqual([]);
    expect(mix({ pieces, style: "Alle Styles", random })).toEqual(["knit"]);
    expect(missing(pieces)).toHaveLength(2);
    expect(mix({ pieces: [], style: "Casual" })).toEqual([]);
  });

  it("recognizes dresses and treats skirts as an alternative to trousers", () => {
    const dress: Piece = { ...samples[0], category: "Einteiler", id: "dress" };
    const skirt: Piece = { ...samples[1], category: "Röcke", id: "skirt" };
    const pieces = [...samples, dress, skirt];
    expect(missing([dress, ...pick("runner")])).toEqual([]);
    for (const pin of [dress, skirt]) {
      const result = mix({ pieces, style: "Alle Styles", pins: [pin.id], random });
      expect(result).toContain(pin.id);
      expect(result).not.toContain("jeans");
      expect(pieces.filter(p => result.includes(p.id) && conflicts(p, pin))).toEqual([pin]);
    }
    expect(categories).toContain("Röcke");
  });

  it("changes the look on shuffle without depending on item ordering", () => {
    const previous = mix({ pieces: samples, style: "Alle Styles", random });
    const result = mix({ pieces: samples, style: "Alle Styles", previous, random });
    expect(sameLook(previous, result)).toBe(false);
    expect(sameLook(previous, [...previous].reverse())).toBe(true);
  });

  it("scores unseen pieces with matching colours and styles closer to the saved looks", () => {
    const example = pick("jeans", "tee", "runner");
    const similar = example.map(p => ({ ...p, id: p.id + "-new" }));
    expect(affinity(similar, [example])).toBeGreaterThan(affinity(pick("pleats", "knit", "loafer"), [example]));
    expect(affinity(similar, [])).toEqual(0);
  });
});
