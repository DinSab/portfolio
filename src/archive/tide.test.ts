import { reservoir } from "./tide.js";

function tank() {
  const levels = [0, 0, 0, 1];
  const advance = reservoir({
    set(...values: number[]) {
      levels.splice(0, 4, ...values);
    },
  });
  return { advance, levels };
}

test("initialising or pausing with reduced motion leaves a flat surface", () => {
  const { advance, levels } = tank();
  advance(0.8, 0, 0, 0.02, true);
  expect(levels).toEqual([0, 0, 0, 0]);
  advance(-0.9, 0.2, 0, 0.02, false);
  expect(Math.abs(levels[0])).toBeGreaterThan(0.01);
  advance(0, 0, 0, 0, true);
  expect(levels).toEqual([0, 0, 0, 0]);
});

test.each([30, 60, 155])("a sweep produces a bounded wave that settles at %i Hz", (fps) => {
  const { advance, levels } = tank();
  let high = 0, low = 0;
  for (let frame = 0; frame < 7 * fps; frame++) {
    const t = frame / fps;
    const x = Math.max(-1, Math.min(1, 6 * t - 1));
    advance(x, 0, 0, 1 / fps, false);
    const [a, b, c, d] = levels;
    expect(Math.hypot(a, b) + Math.hypot(c, d)).toBeLessThan(0.17);
    high = Math.max(high, a);
    low = Math.min(low, a);
  }
  expect(high).toBeGreaterThan(0.01);
  expect(low).toBeLessThan(-0.01);
  expect(Math.hypot(...levels)).toBeLessThan(0.0001);
});
