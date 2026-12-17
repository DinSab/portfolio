import { network, type Arrival, type Corridor, type Ride } from '../../../sg-live/traffic';

export const stations = {
  bus: '8574095',
  rail: '8506302',
  market: '8574471',
  north: '8511847',
  arrivals: '8506302',
  tram: '8506270',
  fiden: '8506303',
  south: '8574257',
  west: '8574223',
} as const;
export type Board = keyof typeof stations;
type Stop = {
  station?: { id?: string; name?: string; coordinate?: { x: number; y: number } };
  departureTimestamp?: number | null;
  arrivalTimestamp?: number | null;
  prognosis?: { departure?: string | null; arrival?: string | null; platform?: string | null };
  platform?: string | null;
  delay?: number | null;
};
type Entry = {
  name?: string;
  category?: string;
  number?: string;
  to?: string;
  trip?: { id?: string; date?: string };
  stop?: Stop;
  passList?: Stop[];
  cancelled?: boolean;
};
const clean = (s: string) =>
  s
    .replace(/^St\. Gallen,? /, '')
    .replace(/ \(Bus\)$/, '')
    .slice(0, 80);
const seconds = (iso: unknown) =>
  typeof iso === 'string' ? Date.parse(iso.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')) / 1000 : NaN;
function coordinates(p: Stop) {
  const c = p.station?.coordinate;
  return c && Number.isFinite(c.x) && Number.isFinite(c.y)
    ? [(c.y - 9.37445) * 75400, (47.4248 - c.x) * 111180]
    : undefined;
}
function corridor(board: Board, stops: Stop[], line: string): Corridor | null {
  const next = stops[1]?.station?.id;
  const ids = stops.slice(1, 5).map((p) => p.station?.id);
  switch (board) {
    case 'bus':
      if (next === '8589560') return ids.includes('8589647') ? 'campus' : 'north';
      if (next === stations.south) return 'south';
      if (ids.includes(stations.market)) {
        if (ids.includes('8550757')) return 'toSpis';
        if (stops.some((p) => p.station?.name?.includes('Schützengarten'))) return 'schuetzen';
        return 'east';
      }
      if (next === stations.west || /Stahl|Vonwil|Rosenbergstrasse/.test(stops[1]?.station?.name ?? ''))
        return 'west';
      return null;
    case 'rail': {
      if (next === stations.tram) return 'tramEast';
      if (['8519306', '8506373'].includes(next ?? '') || /^S2[012]$/.test(line)) return 'tramWest';
      const xy = stops[1] && coordinates(stops[1]);
      if (!xy) return null;
      return xy[0] > -300 || next === '8506121' || next === stations.fiden ? 'eastRail' : 'westRail';
    }
    case 'market':
      if (next === stations.bus) return 'marketIn';
      if (next === '8550757') return 'spis';
      if (next === '8574469') return 'marketEast';
      if (stops[1]?.station?.name?.includes('Schützengarten')) return 'marketNorth';
      return null;
    case 'north':
      return ids.includes(stations.bus) ? 'northIn' : null;
    case 'arrivals':
      return /^S2[012]$/.test(line) ? 'tramWest' : 'westRail';
    case 'south':
      return next === stations.bus ? 'southIn' : null;
    case 'west':
      return next === stations.bus ? 'westIn' : null;
    case 'fiden':
      return next === stations.rail ? 'eastIn' : null;
    case 'tram':
      return next === stations.rail ? 'tramIn' : null;
  }
}

// Use the real stop timestamps. For a stop outside the diorama, shorten the
// visible leg by the fraction of the journey that lies beyond the cut edge.
function callsFor(track: Corridor, stops: Stop[], at: number, late: number, station: string) {
  const path = network[track];
  const calls: Arrival[] = [{ name: station, distance: 0, at, leave: at }];
  const origin = coordinates(stops[0]);
  const start = path.at(0);
  const approach =
    origin && (track === 'eastIn' || track === 'westIn')
      ? Math.hypot(origin[0] - start[0], origin[1] - start[1])
      : 0;
  for (const stop of stops.slice(1, 6)) {
    const time = stop.arrivalTimestamp ?? stop.departureTimestamp;
    const xy = coordinates(stop);
    if (!time || !xy || !stop.station?.name) continue;
    const prev = calls[calls.length - 1];
    const estimated = seconds(stop.arrivalTimestamp ? stop.prognosis?.arrival : stop.prognosis?.departure);
    let end = Number.isFinite(estimated) && Math.abs(estimated - time) < 10800 ? estimated : time + late;
    let gap = Infinity,
      distance = path.length;
    for (let d = prev.distance + 1; d < path.length; d += 4) {
      const [x, z] = path.at(d);
      const delta = Math.hypot(x - xy[0], z - xy[1]);
      if (delta < gap) {
        gap = delta;
        distance = d;
      }
    }
    const hub = stop.station.id === stations.bus || stop.station.id === stations.rail;
    const outside = gap > 65 && !hub;
    if (hub || outside || path.length - distance < 16) distance = path.length;
    const visible = distance - prev.distance;
    // Nearby stops can share one rounded minute. Split the available time
    // along the path instead of racing through the second leg in a few seconds.
    const earlier = calls[calls.length - 2];
    if (earlier && end === prev.at && prev.at === prev.leave && earlier.leave < end) {
      prev.at = prev.leave =
        earlier.leave +
        ((end - earlier.leave) * (prev.distance - earlier.distance)) / (distance - earlier.distance);
    }
    if (end <= prev.leave) end = Math.max(time + late, prev.leave + 5);
    if (approach && calls.length === 1)
      prev.at = prev.leave = end - ((end - at) * visible) / (visible + approach);
    if (outside) {
      const [x, z] = path.at(path.length);
      end = prev.leave + ((end - prev.leave) * visible) / (visible + Math.hypot(x - xy[0], z - xy[1]));
    }
    const dep = seconds(stop.prognosis?.departure);
    const depart = stop.departureTimestamp ?? time;
    const leave =
      outside || hub
        ? end
        : Math.max(end, Number.isFinite(dep) && Math.abs(dep - depart) < 10800 ? dep : depart + late);
    calls.push({ name: clean(stop.station.name), distance, at: end, leave: Math.min(leave, end + 90) });
    if (distance === path.length) break;
  }
  return calls;
}

export function parseBoard(data: unknown, board: Board, now: number): Ride[] {
  const list = (data as { stationboard?: Entry[] })?.stationboard;
  if (!Array.isArray(list)) throw new Error('Missing station board');
  const rides: Ride[] = [];
  const train = board === 'rail' || board === 'tram' || board === 'fiden' || board === 'arrivals';
  for (const row of list) {
    const stop = row?.stop,
      arrivalBoard = board === 'arrivals';
    // The v1 arrivals board also encodes arrival events in departure fields.
    const useArrival = arrivalBoard && !!stop?.arrivalTimestamp;
    const planned = useArrival ? stop?.arrivalTimestamp : stop?.departureTimestamp;
    const stops = row?.passList;
    if (
      !stop ||
      !planned ||
      !Number.isFinite(planned) ||
      row.cancelled ||
      !Array.isArray(stops) ||
      !stops.length ||
      typeof row.to !== 'string' ||
      !row.number ||
      stops[0]?.station?.id !== stations[board]
    )
      continue;
    const proposed = seconds(useArrival ? stop.prognosis?.arrival : stop.prognosis?.departure);
    const fromFeed = Number.isFinite(proposed) && Math.abs(proposed - planned) < 10800;
    const suppliedDelay =
      typeof stop.delay === 'number' && Number.isFinite(stop.delay) && Math.abs(stop.delay) < 180;
    const at = fromFeed ? proposed : planned + (suppliedDelay ? stop.delay! * 60 : 0);
    if (at < now - 9 * 60 || at > now + 30 * 60) continue;
    const number = String(row.number).replace(/^0+(?=\d)/, '');
    const line = (train ? (row.category ?? '') + number : number).slice(0, 10);
    const track = corridor(board, stops, line);
    const station =
      board === 'rail' || arrivalBoard ? 'Bahnhof' : clean(stops[0].station?.name || 'Bahnhof');
    if (!track && board !== 'rail' && board !== 'bus' && board !== 'market') continue;
    const arrival =
      arrivalBoard ||
      ['marketIn', 'tramIn', 'eastIn', 'northIn', 'westIn', 'southIn'].includes(track || '');
    const calls = arrivalBoard
      ? [{ name: 'Bahnhof', distance: 0, at, leave: at + 42 }]
      : track
        ? callsFor(track, stops, at, at - planned, station)
        : [];
    const id = row.trip?.id
      ? [row.trip.id, row.trip.date].join('/')
      : [line, row.name, planned, board].join('/');
    rides.push({
      id,
      line,
      kind: train ? 'train' : 'bus',
      to: clean(row.to),
      station,
      arrival,
      platform: String(stop.prognosis?.platform || stop.platform || '').slice(0, 9),
      at,
      planned,
      prediction: fromFeed || suppliedDelay,
      track: arrivalBoard || calls.length > 1 ? track : null,
      calls,
    });
  }
  return rides;
}

export function mergeBoards(boards: Ride[][]) {
  // Keep both sides of a through journey. A second departure at Marktplatz
  // is redundant if the same outbound ride is already present at Bahnhof.
  const rides = boards.flat();
  const fromHub = new Map(
    rides.filter((r) => !r.arrival && r.station === 'Bahnhof' && r.track).map((r) => [r.id, r]),
  );
  return rides
    .filter((r) => {
      const onward = fromHub.get(r.id);
      if (r.arrival && r.calls.length === 1) {
        // A through train dwells between its reported arrival and departure.
        // A terminating train is only placed at the station, never on a guessed approach.
        if (!onward) return true;
        onward.calls[0].at = Math.min(r.at, onward.at);
        onward.arrived = true;
        return false;
      }
      const last = r.calls.at(-1);
      if (
        r.arrival &&
        onward &&
        last &&
        ['Bahnhof', 'St. Gallen'].includes(last.name) &&
        onward.at > last.at
      ) {
        last.leave = onward.at;
      }
      return r.arrival || r.station === 'Bahnhof' || !onward;
    })
    .sort((a, b) => a.at - b.at);
}
