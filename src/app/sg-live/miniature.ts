import { project, type City, type Point, type route } from './journey';

export type Weather = 'dry' | 'rain' | 'snow';
export type Light = { bright: boolean; warmth: number; west: number };
type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function path(c: Pen, pts: Point[], close = true) {
  c.beginPath();
  for (const [x, y] of pts) c.lineTo(x, y);
  if (close) c.closePath();
}
function polygon(c: Pen, pts: Point[], colour: string, edge = '', width = 0.45) {
  path(c, pts);
  c.fillStyle = colour;
  c.fill();
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke();
  }
}
function line(c: Pen, pts: Point[], colour: string, width: number) {
  path(c, pts, false);
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.stroke();
}
function disc(c: Pen, x: number, y: number, w: number, h: number, colour: string) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  c.fillStyle = colour;
  c.fill();
}
function projected(flat: number[], height = 0, roof = false) {
  const pts: Point[] = [];
  for (let i = 0; i < flat.length; i += roof ? 3 : 2) {
    pts.push(project(flat[i], flat[i + 1], height + (roof ? flat[i + 2] : 0)));
  }
  return pts;
}
function shifted(pts: Point[], x: number, y: number): Point[] {
  return pts.map(([u, v]) => [u + x, v + y]);
}
function depth(points: Point[]) {
  return points.reduce((total, p) => total + p[1], 0) / points.length;
}

const terracotta = [
  ['#ce8b6e', '#dfab85', '#a0614b'],
  ['#c46c50', '#d98c66', '#934837'],
  ['#a58577', '#c9ae92', '#87675d'],
  ['#d29b74', '#ebbb8c', '#ae7054'],
  ['#9c7366', '#bc8b72', '#815747'],
  ['#80928b', '#abb8a5', '#576d68'],
];
const slate = [
  ['#5e6f77', '#77828b', '#42515c'],
  ['#505d6d', '#6e7782', '#384557'],
  ['#545866', '#706f7a', '#403d49'],
];
const copper = ['#518278', '#85a998', '#376159'];
const frost = ['#e5e9e8', '#fffdfa', '#bdcfd4'];

// The three churches have individually placed towers. All other heights, façade
// details, roof colours and trees are illustrations, not a survey of the city.
function tower(c: Pen, x: number, z: number, abbey: boolean, dark: boolean) {
  const [u, v] = project(x, z);
  const w = abbey ? 8 : 6,
    y = v - (abbey ? 37 : 39);
  const stone = dark ? '#afb0ad' : '#fff0cf',
    shade = dark ? '#707d83' : '#d3b28c';
  polygon(
    c,
    [
      [u - w, y],
      [u + w, y + 2],
      [u + w, v],
      [u - w, v - 2],
    ],
    stone,
    shade,
  );
  polygon(
    c,
    [
      [u + w, y + 2],
      [u + w + 4, y - 2],
      [u + w + 4, v - 4],
      [u + w, v],
    ],
    shade,
  );
  for (const h of [y + 1, y + 12, y + 22])
    line(
      c,
      [
        [u - w - 1, h],
        [u + w + 1, h + 2],
        [u + w + 4, h - 2],
      ],
      '#84715c',
      1.3,
    );
  for (const dx of [-2.2, 2.2]) {
    disc(c, u + dx, y + 6, 1.25, 2.75, '#394642');
    c.fillStyle = '#394642';
    c.fillRect(u + dx - 1.25, y + 6, 2.5, 3.8);
  }
  disc(c, u, y + 18, 4, 4, '#454339');
  disc(c, u, y + 18, 3.1, 3.1, '#f7dc9b');
  line(
    c,
    [
      [u - 2, y + 17],
      [u, y + 18],
      [u + 1, y + 15],
    ],
    '#3a3932',
    0.85,
  );
  if (abbey) {
    for (const [dy, r, h] of [
      [-2, 9, 6],
      [-9, 5.8, 6],
      [-16, 3.3, 4],
    ]) {
      disc(c, u + 1, y + dy, r, h, '#315a55');
      disc(c, u - 1, y + dy - 1, r * 0.66, h * 0.86, '#6f9e8a');
      line(
        c,
        [
          [u - r + 1, y + dy + 3],
          [u + r + 1, y + dy + 3],
        ],
        '#35504b',
        1,
      );
    }
  } else {
    polygon(
      c,
      [
        [u - w - 1, y],
        [u + 1, y - 29],
        [u + w + 2, y + 2],
      ],
      '#265c59',
    );
    polygon(
      c,
      [
        [u - w - 1, y],
        [u + 1, y - 29],
        [u, y + 1],
      ],
      '#548676',
    );
  }
  const top = y - (abbey ? 23 : 32);
  line(
    c,
    [
      [u + 1, top + 4],
      [u + 1, top - 4],
    ],
    '#9c793a',
    1.2,
  );
  disc(c, u + 1, top, 1.65, 1.65, '#d4a34d');
}

function house(c: Pen, building: City['buildings'][number], dark: boolean, snowy: boolean, seed: number) {
  const [height, landmark, outline, roofs] = building;
  const base = projected(outline);
  const top = projected(outline, height);
  const walls = dark ? ['#78848a', '#525d68', '#464c58'] : ['#ffefd2', '#e9d2b6', '#b59f88'];
  const colours = snowy
    ? dark
      ? ['#9fafbd', '#bbc8d3', '#788fa4']
      : frost
    : landmark
      ? copper
      : dark
        ? slate[seed % slate.length]
        : terracotta[seed % terracotta.length];
  const edges = base
    .map((a, i) => ({ a, b: base[(i + 1) % base.length], i }))
    .sort((p, q) => p.a[1] + p.b[1] - q.a[1] - q.b[1]);
  const offset = height * 0.747;
  for (const { a, b, i } of edges) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    // The ordered edge determines how much direct light this wall receives.
    const lit = Math.abs(dy) < Math.abs(dx) * 0.42;
    const tone = lit ? 0 : dx * dy > 0 ? 1 : 2;
    polygon(c, [a, b, top[(i + 1) % base.length], top[i]], walls[tone], dark ? '#35434f' : '#ad957a', 0.32);
    const bays = Math.floor(Math.abs(dx) / 4.2);
    if (bays < 1) continue;
    for (let n = 0; n < bays; n++) {
      const x = a[0] + (dx * (n + 0.5)) / bays,
        y = a[1] + (dy * (n + 0.5)) / bays;
      for (let s = 2.8; s < offset - 1; s += 3.4) {
        c.fillStyle = dark
          ? Math.round(seed + n + s * 3) % 4 === 0
            ? '#ffdc93'
            : '#263241'
          : lit
            ? '#95866f'
            : '#74685d';
        c.fillRect(x - 0.66, y - s, 1.32, 1.95);
      }
    }
  }
  polygon(c, top, colours[2], '#645240', 0.45);
  for (const face of roofs) {
    const pts = projected(face, height, true);
    const edgeHeight = face.filter((_, i) => i % 3 === 2);
    const high = edgeHeight.indexOf(Math.max(...edgeHeight));
    const centre = depth(pts);
    const index = pts[high][1] + edgeHeight[high] * 0.747 > centre ? 1 : pts[high][0] > pts[0][0] ? 0 : 2;
    polygon(c, pts, colours[index], dark ? '#394350' : '#896553', 0.29);
  }
  if (landmark === 1) {
    tower(c, 205, 158, true, dark);
    tower(c, 229, 178, true, dark);
  } else if (landmark === 2) tower(c, 188, 52, false, dark);
  else if (landmark === 3) tower(c, 134, -330, false, dark);
}

function tree(c: Pen, [x, y]: Point, seed: number, dark: boolean, snowy: boolean) {
  const r = 3 + (seed % 4);
  const leaf = dark ? ['#2c5150', '#253e40', '#3b5855'] : ['#759269', '#5d7f62', '#98a873', '#a5aa68'];
  disc(c, x + 2, y, r + 2, r * 0.54, '#27332730');
  line(
    c,
    [
      [x, y],
      [x, y - 6],
    ],
    '#705239',
    1.2,
  );
  disc(c, x, y - r - 2, r, r * 1.18, leaf[seed % leaf.length]);
  disc(
    c,
    x - r * 0.3,
    y - r * 1.38 - 2,
    r * 0.72,
    r * 0.8,
    snowy ? '#e0e7e8' : dark ? '#557365' : '#b6c588',
  );
}

export const width = 960,
  height = 620;
export function paintCity(city: City, light: Light, weather: Weather, scale: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  c.translate(width / 2, height / 2 + 10);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const dark = !light.bright,
    snowy = weather === 'snow';
  const cut = projected(city.outline);
  const base = dark ? '#343c45' : '#d8c6a7';
  const land = dark ? '#586468' : snowy ? '#e2e9e9' : weather === 'rain' ? '#cacac0' : '#eee2c8';
  const rim = dark ? '#647476' : '#fff6dd';
  polygon(c, shifted(cut, 0, 20), base);
  polygon(c, shifted(cut, 0, 14), dark ? '#434e55' : '#e7d4b6');
  polygon(c, shifted(cut, 0, 8), base);
  polygon(c, cut, land, rim, 2.2);
  for (const field of city.fields)
    polygon(c, projected(field), dark ? '#3b5652' : snowy ? '#bfd0c8' : '#bbc78f');
  const pavement = dark ? '#39434d' : weather === 'rain' ? '#8e999a' : '#c1b9a9';
  for (const [w, pts] of city.roads) {
    const lane = projected(pts);
    line(c, lane, w > 5 ? pavement : dark ? '#45505a' : '#d6cbb6', w);
    if (w >= 8) {
      c.setLineDash([3, 4]);
      line(c, lane, dark ? '#b3a88b' : '#fff9de', 0.55);
      c.setLineDash([]);
    }
  }
  for (const pts of city.rail) {
    const rail = projected(pts);
    line(c, rail, dark ? '#202e39' : '#908779', 2.2);
    line(c, rail, dark ? '#616c70' : '#dbceba', 1.2);
  }
  const draw: { y: number; run: () => void }[] = [];
  for (const [i, b] of city.buildings.entries()) {
    const pts = projected(b[2]);
    const dx = (0.37 - 0.76 * light.west) * b[0];
    const shadow = shifted(pts, dx, b[0] * 0.48);
    polygon(c, shadow, dark ? '#111a244a' : '#44392926');
    draw.push({ y: depth(pts), run: () => house(c, b, dark, snowy, (i * 137 + 13) % 991) });
  }
  for (const [i, p] of city.trees.entries()) {
    const point = project(...p);
    draw.push({ y: point[1], run: () => tree(c, point, i, dark, snowy) });
  }
  draw.sort((a, b) => a.y - b.y).forEach((item) => item.run());
  if (light.warmth > 0.02 || weather === 'rain') {
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = weather === 'rain' ? '#34618124' : 'rgba(243,139,60,' + light.warmth * 0.22 + ')';
    c.fillRect(-width / 2, -height / 2 - 10, width, height);
    c.restore();
  }
  return canvas;
}

export function bus(
  c: Pen,
  path: ReturnType<typeof route>,
  distance: number,
  size: number,
  dark: boolean,
  colour: string,
) {
  const [x, z] = path.at(distance);
  const p = path.at(distance - 8),
    q = path.at(distance + 8);
  const angle = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const u = Math.cos(angle) * size,
    v = Math.sin(angle) * size;
  const point = (a: number, b: number, h: number): Point =>
    project(x + a * u - b * v, z + a * v + b * u, h * size);
  const corners = [
    [-10, -3.2],
    [10, -3.2],
    [10, 3.2],
    [-10, 3.2],
  ];
  const box = (h: number) => corners.map(([a, b]) => point(a, b, h));
  polygon(c, shifted(box(0), 1.6, 2.1), '#381d1466', '#381d142c', 2);
  const base = box(0.8);
  const sides = [0, 1, 2, 3].sort(
    (a, b) => base[a][1] + base[(a + 1) % 4][1] - base[b][1] - base[(b + 1) % 4][1],
  );
  for (const i of sides) {
    const [a, b] = corners[i],
      [e, f] = corners[(i + 1) % 4];
    const pos = (t: number, h: number) => point(a + (e - a) * t, b + (f - b) * t, h);
    const band = (start: number, end: number, h: number, top: number, colour: string) => {
      polygon(c, [pos(start, h), pos(end, h), pos(end, top), pos(start, top)], colour);
    };
    band(0, 1, 0.6, 6.8, '#ffe9cb');
    band(0, 1, 0.65, 2.7, colour);
    band(0.035, 0.965, 3.1, 6.25, '#1b3440');
    if (i % 2 === 0) {
      for (let j = 1; j < 6; j++) band(j / 6 - 0.012, j / 6 + 0.012, 3, 6.3, '#729294');
      for (const t of [0.2, 0.82]) {
        const [cx, cy] = pos(t, 0.9);
        disc(c, cx, cy, 1.46 * size, 1.5 * size, '#232321');
        disc(c, cx, cy, 0.63 * size, 0.64 * size, '#a2a19d');
      }
    } else if (i === 1) {
      for (const t of [0.18, 0.82])
        disc(c, ...pos(t, 2), 0.65 * size, 0.6 * size, dark ? '#fff6aa' : '#fff');
    }
  }
  polygon(c, box(6.8), '#fff9e8', colour, 0.38);
  polygon(c, [point(-7, -2, 7), point(3, -2, 7), point(3, 2, 7), point(-7, 2, 7)], '#b4c0ba');
}
// Each rail car follows its own tangent, so the train bends along the tracks.
export function train(c: Pen, path: ReturnType<typeof route>, d: number, size: number, colour: string) {
  const length = Math.min(path.length / 3.3, 21 * size);
  const middle = Math.max(1.5 * length, Math.min(path.length - 1.5 * length, d));
  for (let i = -1; i <= 1; i++) {
    const at = middle + i * length;
    const [x, z] = path.at(at);
    const [ax, az] = path.at(at - length / 2),
      [bx, bz] = path.at(at + length / 2);
    const angle = Math.atan2(bz - az, bx - ax);
    const u = Math.cos(angle),
      v = Math.sin(angle);
    const point = (a: number, b: number, h: number): Point =>
      project(x + u * a - v * b * size, z + v * a + u * b * size, h * size);
    const half = length * 0.48;
    const body = (h: number) => [
      point(-half, -2.9, h),
      point(half, -2.9, h),
      point(half, 2.9, h),
      point(-half, 2.9, h),
    ];
    polygon(c, shifted(body(0), 1.5, 1.5), '#11222d61');
    const side = 0.267 * -v + 0.964 * u > 0 ? 2.9 : -2.9;
    const stripe = (a: number, b: number, fill: string) =>
      polygon(
        c,
        [point(-half, side, a), point(half, side, a), point(half, side, b), point(-half, side, b)],
        fill,
      );
    stripe(0.4, 7, '#f5f1df');
    stripe(0.5, 2.1, colour);
    stripe(2.7, 5.8, '#142d42');
    for (let j = 1; j < 7; j++)
      line(
        c,
        [point(half * (j / 3.5 - 1), side, 2.7), point(half * (j / 3.5 - 1), side, 5.8)],
        '#a5b4b2',
        0.45 * size,
      );
    const end = (0.267 * u + 0.964 * v > 0 ? 1 : -1) * half;
    polygon(
      c,
      [point(end, -2.9, 0.4), point(end, 2.9, 0.4), point(end, 2.9, 7), point(end, -2.9, 7)],
      i === 0 ? colour : '#da452f',
    );
    polygon(
      c,
      [point(end, -2.5, 3), point(end, 2.5, 3), point(end, 2.5, 6), point(end, -2.5, 6)],
      '#172e3f',
    );
    polygon(c, body(7), '#ebeff0', colour, 0.6 * size);
    line(c, [point(-half * 0.62, 0, 7), point(half * 0.62, 0, 7)], '#8398a3', 2.2 * size);
  }
}
