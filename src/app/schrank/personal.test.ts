import { fresh, personalOnly, samples } from "./model";
import { parseList } from "./pieceList";
import { readBackup } from "./store";

const item = { ...samples[0], id: "p-bada55ed", name: "Test" };
const file = (value: unknown) => ({ text: async () => JSON.stringify(value) }) as File;

it("starts without examples and keeps only personal pieces in a mixed saved outfit", () => {
  expect(fresh.pieces).toEqual([]);
  const data = personalOnly({ pieces: [...samples, item], looks: [
    { ids: ["jeans"], style: "Casual" },
    { ids: ["jeans", item.id], style: "Casual" },
    { ids: [item.id], style: "Alle Styles" },
  ] });
  expect(data.pieces).toEqual([item]);
  expect(data.looks).toEqual([{ ids: [item.id], style: "Casual" }]);
});

it("restores text entries and rejects incomplete photo backups", async () => {
  const data = { pieces: [item], looks: [] };
  const backup = { version: 2, data, photos: {}, withoutPhoto: [item.id] };
  expect((await readBackup(file(backup))).data).toEqual(data);
  await expect(readBackup(file({ ...backup, withoutPhoto: [] }))).rejects.toThrow();
  const old = { version: 1, data: { pieces: samples, looks: [], demo: true }, photos: {} };
  expect((await readBackup(file(old))).data).toEqual(fresh);
});

it("accepts plain and structured lists, allowing identical items and unknown colours", () => {
  const parsed = parseList("Schwarze Jeans\nCap\nCap\nBlouson | Jacken | Oliv | Streetwear, Casual");
  expect(parsed).toHaveLength(4);
  expect(parsed[0]).toMatchObject({ category: "Hosen", colour: "Schwarz" });
  expect(parsed[1]).toMatchObject({ category: "Accessoires", colour: "Offen" });
  expect(parsed[3]).toMatchObject({ category: "Jacken", colour: "Oliv", styles: ["Streetwear", "Casual"] });
  expect(() => parseList("Cap\nShirt | Quatsch")).toThrow("Zeile 2");
});
