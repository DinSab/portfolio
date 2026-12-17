import streets from '../../../public/sg-live/strecken.json';
import tracks from '../../../public/sg-live/gleise.json';
import { project, route, type Point } from './journey';

const reverse = (points: number[]) => {
  const result: number[] = [];
  for (let i = points.length - 2; i >= 0; i -= 2) result.push(points[i], points[i + 1]);
  return result;
};
const { eastRail, spis } = tracks.paths;
const paths = {
  ...streets.paths,
  ...tracks.paths,
  eastIn: reverse(eastRail),
  toSpis: [...streets.paths.market, ...spis],
};
export type Corridor = keyof typeof paths;
export type Kind = 'bus' | 'train';
export type Arrival = { name: string; distance: number; at: number; leave: number };
export type Ride = {
  id: string;
  line: string;
  kind: Kind;
  to: string;
  platform: string;
  station: string;
  track: Corridor | null;
  at: number;
  planned: number;
  prediction: boolean;
  calls: Arrival[];
  arrival: boolean;
  arrived?: boolean;
};
export type Feed = { updated: number; partial: boolean; rides: Ride[] };
export type Filter = 'all' | Kind;
export const network = Object.fromEntries(
  Object.entries(paths).map(([key, points]) => {
    const path = route(points);
    const outline: Point[] = [];
    for (let i = 0; i < points.length; i += 2) outline.push(project(points[i], points[i + 1]));
    return [key, { ...path, outline }];
  }),
) as Record<Corridor, ReturnType<typeof route> & { outline: Point[] }>;

export function position(ride: Ride, now: number) {
  const { calls, kind } = ride;
  if (!ride.track || !calls.length) return;
  const first = calls[0],
    last = calls[calls.length - 1];
  // Model a short dwell around an observed stop event, never an entire
  // timetable interval at the edge of the map.
  if (
    now < first.at - (ride.arrival || ride.arrived ? 0 : kind === 'train' ? 90 : 18) ||
    now > last.leave + (ride.arrival ? 18 : 0)
  )
    return;
  for (let i = 0; i < calls.length; i++) {
    const stop = calls[i];
    if (now <= stop.leave || i === calls.length - 1) {
      const prev = calls[i - 1];
      if (!prev || now >= stop.at) return { distance: stop.distance, next: stop.name, stopped: true };
      const fraction = (now - prev.leave) / Math.max(1, stop.at - prev.leave);
      return {
        distance: prev.distance + fraction * (stop.distance - prev.distance),
        next: stop.name,
        stopped: false,
      };
    }
  }
}

export function activeRides(rides: Ride[], now: number) {
  // One trip can occur on several boards. Prefer its latest active leg.
  const visible = new Map<string, Ride>();
  for (const ride of rides) {
    if (!position(ride, now)) continue;
    const old = visible.get(ride.id);
    if (!old || (ride.at <= now && old.at < ride.at) || (old.arrival && !ride.arrival && now >= ride.at))
      visible.set(ride.id, ride);
  }
  return [...visible.values()];
}

export function colour(ride: Ride) {
  if (ride.kind === 'train') return ride.line.startsWith('S') ? '#185682' : '#243956';
  const n = parseInt(ride.line, 10);
  if (n >= 100) return '#966014';
  return (
    [
      '#a7361a',
      '#9e392c',
      '#18726d',
      '#754d8e',
      '#2d6486',
      '#cf3f21',
      '#367258',
      '#973e65',
      '#7f5734',
      '#046d86',
      '#8d3b2b',
      '#575789',
      '#58652d',
    ][n] || '#973e65'
  );
}

// Standalone animation for offline use and for previewing future departures.
// It never supplies times, platform assignments or delays to the live board.
const examples: [string, string, Corridor][] = [
  ['1', 'Stephanshorn', 'east'],
  ['2', 'Wolfganghof', 'west'],
  ['3', 'Wittenbach', 'schuetzen'],
  ['4', 'Säntispark', 'marketIn'],
  ['5', 'Rotmonten', 'north'],
  ['6', 'Heiligkreuz', 'schuetzen'],
  ['7', 'Hinterberg', 'south'],
  ['8', 'Neudorf', 'east'],
  ['9', 'Neudorf', 'campus'],
  ['10', 'Röteli', 'north'],
  ['11', 'Wittenbach', 'south'],
  ['12', 'Theater', 'east'],
  ['121', 'Heiden', 'east'],
  ['151', 'Spisertor', 'toSpis'],
  ['IC5', 'Rorschach', 'eastRail'],
  ['S21', 'Trogen', 'tramEast'],
  ['S1', 'Wil SG', 'eastIn'],
  ['IR13', 'Chur', 'eastRail'],
];
export const demoRides: Ride[] = examples.map(([line, to, track], i) => ({
  id: 'demo-' + line,
  kind: i >= 14 ? 'train' : 'bus',
  line,
  track,
  to,
  station: 'Bahnhof',
  platform: '',
  at: 0,
  planned: 0,
  prediction: false,
  arrival: false,
  calls: [],
}));
export function demoDistance(ride: Ride, seconds: number) {
  const path = network[ride.track!];
  const seed = ride.id.split('').reduce((v, c) => (31 * v + c.charCodeAt(0)) % 991, 0);
  return (
    path.length *
    ((seconds / Math.max(16, path.length / (ride.kind === 'train' ? 22 : 13)) + ((seed * 37) % 97) / 97) %
      1)
  );
}
