import { project, type Point } from './journey';
import { bus, train } from './miniature';
import { network, colour, demoDistance, position, type Ride } from './traffic';

export type Fleet = {
  rides: Ride[];
  selected?: Ride;
  now: number;
  demo: boolean;
};
export type Hit = { x: number; y: number; radius: number; ride: Ride };
export function locate(ride: Ride, fleet: Fleet, time: number) {
  if (!ride.track) return;
  const distance = fleet.demo ? demoDistance(ride, time) : position(ride, fleet.now)?.distance;
  if (distance === undefined) return;
  const path = network[ride.track];
  const point = project(...path.at(distance));
  return { point, path, ride, distance };
}

export function drawFleet(
  c: CanvasRenderingContext2D,
  fleet: Fleet,
  scale: number,
  time: number,
  dark: boolean,
) {
  const vehicles = fleet.rides.flatMap((ride) => locate(ride, fleet, time) ?? []);
  vehicles.sort((a, b) => Number(a.ride === fleet.selected) - Number(b.ride === fleet.selected));
  const selected = vehicles.find((v) => v.ride === fleet.selected);
  if (selected && selected.ride.calls.length !== 1) {
    const ink = colour(selected.ride);
    c.beginPath();
    for (const [x, y] of selected.path.outline) c.lineTo(x, y);
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = '#fff7e8e0';
    c.lineWidth = 6 / scale;
    c.stroke();
    c.strokeStyle = ink;
    c.lineWidth = 3.5 / scale;
    c.stroke();
    for (const stop of selected.ride.calls) {
      const [x, y] = project(...selected.path.at(stop.distance));
      c.beginPath();
      c.arc(x, y, 4 / scale, 0, Math.PI * 2);
      c.fillStyle = '#fff6e3';
      c.fill();
      c.lineWidth = 1.8 / scale;
      c.stroke();
    }
  }
  for (const { ride, path, distance } of vehicles) {
    const size = Math.max(0.84, Math.min(3.4, (ride === fleet.selected ? 1.65 : 1.14) / scale));
    if (ride.kind === 'train') train(c, path, distance, size, colour(ride));
    else bus(c, path, distance, size, dark, colour(ride));
  }
  return vehicles.reverse();
}

// Badges are drawn in screen space. Reserve space for selected vehicles first.
// Every vehicle remains accessible via the timetable even in a crowded station.
export function drawLabels(
  c: CanvasRenderingContext2D,
  vehicles: ReturnType<typeof drawFleet>,
  fleet: Fleet,
  screen: (p: Point) => Point,
  w: number,
  h: number,
  landmarks: HTMLElement[],
  anchors: Point[],
) {
  const hits: Hit[] = [];
  const compact = w < 580;
  const occupied: { x: number; y: number; w: number; h: number }[] = [];
  const place = (x: number, y: number, width: number, height: number) => {
    if (x < width / 2 + 5 || x > w - width / 2 - 5 || y < height / 2 + 5 || y > h - height / 2 - 5)
      return false;
    if (window.innerWidth <= 900 ? y < 63 && x > w - 168 : x > w - 105 && Math.abs(y - h / 2) < 89)
      return false;
    if (
      occupied.some(
        (r) => Math.abs(x - r.x) < (r.w + width) / 2 + 3 && Math.abs(y - r.y) < (r.h + height) / 2 + 3,
      )
    )
      return false;
    occupied.push({ x, y, w: width, h: height });
    return true;
  };
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = (compact ? '600 10px' : '600 11px') + ' SGGeist, Arial';
  for (const item of vehicles) {
    const [x, y] = screen(item.point);
    if (x < -2 || x > w + 2 || y < 0 || y > h) continue;
    const ride = item.ride,
      active = ride === fleet.selected;
    hits.push({ x, y: y - 4, radius: compact ? 13 : 16, ride });
    const bw = Math.ceil(c.measureText(ride.line).width) + (compact ? 12 : 15),
      bh = compact ? 17 : 20;
    const gap = active ? 28 : 23;
    const offsets = [
      [0, -gap],
      [0, gap - 6],
      [bw / 2 + 10, -13],
      [-bw / 2 - 10, -13],
      [bw / 2 + 18, 12],
      [-bw / 2 - 18, 12],
      [0, -46],
      [0, 38],
    ];
    for (const [dx, dy] of offsets) {
      const u = x + dx,
        v = y + dy;
      if (!place(u, v, bw, bh)) continue;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.strokeStyle = colour(ride);
      c.lineWidth = 1;
      c.stroke();
      c.beginPath();
      c.roundRect(u - bw / 2, v - bh / 2, bw, bh, ride.kind === 'train' ? 3 : 7);
      c.fillStyle = colour(ride);
      c.fill();
      c.strokeStyle = active ? '#fff' : '#fff9e3cd';
      c.lineWidth = active ? 2.4 : 1;
      c.stroke();
      c.fillStyle = 'white';
      c.fillText(ride.line, u, v + 0.5);
      hits.unshift({ x: u, y: v, radius: Math.max(13, bw / 2), ride });
      break;
    }
  }
  c.restore();
  landmarks.forEach((label, i) => {
    const [x, y] = screen(anchors[i]);
    const below = i === 0 || i === 3;
    const labelWidth = [75, 85, 90, 95][i];
    label.hidden = !place(x, y + (below ? 25 : -25), labelWidth, 34);
    label.style.left = x + 'px';
    label.style.top = y + 'px';
  });
  return hits;
}
