export type Point = [number, number];
export type City = {
  outline: number[];
  fields: number[][];
  roads: [number, number[]][];
  rail: number[][];
  buildings: [number, number, number[], number[][]][];
  trees: Point[];
};

// Positions are in metres east and south from the centre of the old town.
// A fixed orthographic camera allows the static geometry to be cached at high resolution.
export function project(x: number, z: number, h = 0): Point {
  return [0.964 * x - 0.267 * z, (0.267 * x + 0.964 * z) * 0.665 - h * 0.747];
}
export function route(points: number[]) {
  const lengths = [0];
  for (let i = 2; i < points.length; i += 2) {
    lengths.push(
      lengths[lengths.length - 1] + Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]),
    );
  }
  const length = lengths[lengths.length - 1];
  function at(distance: number): Point {
    const d = Math.min(length, Math.max(0, distance));
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < d) i++;
    const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const q = 2 * i;
    return [points[q - 2] * (1 - t) + points[q] * t, points[q - 1] * (1 - t) + points[q + 1] * t];
  }
  return { at, length };
}
