import { merge, MergeConflict, type Manifest } from "./merge";
import { samples, type Look, type Piece } from "./model";

const a = { ...samples[0], id: "p-00000001" };
const b = { ...samples[1], id: "p-00000002" };
const c = { ...samples[2], id: "p-00000003" };
const ab: Look = { ids: [a.id, b.id], style: "Casual" };
const bc: Look = { ids: [b.id, c.id], style: "Streetwear" };
const photo = { [a.id]: "photo-1" };
function snapshot(pieces: Piece[], photos: Manifest["photos"] = {}, looks: Look[] = []): Manifest {
  return { data: { pieces, looks }, photos };
}
const empty = snapshot([]);
const initial = snapshot([a, b], photo, [ab]);

it("adopts the first snapshot from either device and deduplicates the same restored backup", () => {
  expect(merge(empty, initial, empty)).toEqual(initial);
  expect(merge(empty, empty, initial)).toEqual(initial);
  const restored = JSON.parse(JSON.stringify(initial));
  restored.data.looks[0].ids.reverse();
  restored.data.pieces[0].styles.reverse();
  expect(merge(empty, restored, initial)).toEqual(initial);
});

it("combines separate edits on one piece, a new photo, and both devices' additions", () => {
  const d = { ...b, id: "p-00000004" };
  const fav = { ...a, favourite: true };
  const laundry = { ...a, status: "In der Wäsche" } as const;
  const local = snapshot([c, fav, b], photo, [bc, ab]);
  const remote = snapshot([d, laundry, b], { [a.id]: "photo-2" }, [ab]);
  const previous = JSON.stringify([initial, local, remote]);
  expect(merge(initial, local, remote)).toEqual(
    snapshot([c, d, { ...laundry, favourite: true }, b], remote.photos, [bc, ab]));
  expect(JSON.stringify([initial, local, remote])).toBe(previous);
});

it("keeps deletions of pieces, their photos and dependent looks in either direction", () => {
  const edited = snapshot([a, c, b], photo, [bc, ab]);
  const deleted = snapshot([b]);
  const expected = snapshot([c, b], {}, [bc]);
  expect(merge(initial, edited, deleted)).toEqual(expected);
  expect(merge(initial, deleted, edited)).toEqual(expected);
  expect(merge(initial, deleted, deleted)).toEqual(deleted);
});

it("retains independent look and photo deletions even if the piece changed", () => {
  const changed = [{ ...a, name: "Shirt" }, b];
  expect(merge(initial, snapshot([a, b]), snapshot(changed, photo, [ab]))).toEqual(snapshot(changed));
});

it("resolves only conflicting fields and retains other edits from each side", () => {
  const local = snapshot([{ ...a, name: "A", favourite: true }, b], photo, [ab]);
  const remote = snapshot([{ ...a, name: "B", colour: "Rot" }, b], photo, [ab]);
  expect(() => merge(initial, local, remote)).toThrow(MergeConflict);
  for (const prefer of ["local", "remote"] as const) {
    expect(merge(initial, local, remote, prefer).data.pieces[0]).toEqual({
      ...a, name: prefer === "local" ? "A" : "B", favourite: true, colour: "Rot",
    });
  }
});

it("detects competing photo edits and conflicts between deletion and a photo update", () => {
  const local = snapshot([a, b], { [a.id]: "photo-local" }, [ab]);
  const remote = snapshot([a, b], { [a.id]: "photo-remote" }, [ab]);
  const deleted = snapshot([b]);
  expect(() => merge(initial, local, remote)).toThrow(MergeConflict);
  expect(merge(initial, local, remote, "remote")).toEqual(remote);
  expect(() => merge(initial, deleted, remote)).toThrow(MergeConflict);
  expect(merge(initial, deleted, remote, "remote")).toEqual(remote);
  expect(merge(initial, deleted, remote, "local")).toEqual(deleted);
});

it("protects a newly saved look from losing a piece and distinguishes explicit unbookmarking", () => {
  const deleted = snapshot([b]);
  const base = snapshot([a, b], photo);
  expect(() => merge(base, initial, deleted)).toThrow(MergeConflict);
  expect(merge(base, initial, deleted, "local")).toEqual(initial);
  expect(merge(base, initial, deleted, "remote")).toEqual(deleted);
  const changed = snapshot([a, b], photo, [{ ...ab, style: "Minimal" }]);
  expect(() => merge(initial, changed, base)).toThrow(MergeConflict);
  expect(merge(initial, changed, base, "local")).toEqual(changed);
  expect(merge(initial, changed, base, "remote")).toEqual(base);
});
