import { mergeBoards, parseBoard, stations, type Board } from './boards';
import type { Feed } from '../../../sg-live/traffic';

const fields = [
  'name',
  'to',
  'category',
  'number',
  'trip',
  'cancelled',
  'stop/platform',
  'stop/departureTimestamp',
  'stop/arrivalTimestamp',
  'stop/prognosis/arrival',
  'stop/delay',
  'stop/prognosis/departure',
  'stop/prognosis/platform',
  'passList/station/id',
  'passList/station/name',
  'passList/station/coordinate',
  'passList/arrivalTimestamp',
  'passList/departureTimestamp',
  'passList/prognosis/arrival',
  'passList/prognosis/departure',
];
const limits: Record<Board, number> = {
  bus: 130,
  rail: 38,
  arrivals: 38,
  market: 88,
  north: 24,
  tram: 18,
  fiden: 18,
  south: 57,
  west: 58,
};
function queryTime(seconds: number) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(seconds * 1000);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return get('year') + '-' + get('month') + '-' + get('day') + ' ' + get('hour') + ':' + get('minute');
}

async function board(key: Board, now: number) {
  const url = new URL('https://transport.opendata.ch/v1/stationboard');
  url.searchParams.set('id', stations[key]);
  if (key === 'arrivals') url.searchParams.set('type', 'arrival');
  url.searchParams.set('limit', String(limits[key]));
  url.searchParams.set('datetime', queryTime(now - 8 * 60));
  for (const field of fields) url.searchParams.append('fields[]', 'stationboard/' + field);
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SG-Live-Miniature/1.0 (din-sabic.ch)' },
    signal: AbortSignal.timeout(6500),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Station unavailable');
  return parseBoard(await res.json(), key, now);
}
async function fetchTraffic(now: number): Promise<Feed | null> {
  const results = await Promise.allSettled(
    (Object.keys(stations) as Board[]).map((key) => board(key, now)),
  );
  const good = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!good.length) return null;
  return { updated: now, partial: good.length < results.length, rides: mergeBoards(good) };
}

// A fixed set of station IDs and a shared per-minute request bound upstream
// traffic independently of visitor count. No user-supplied query is forwarded.
let cached: { minute: number; data: Promise<Feed | null> } | undefined;
export async function GET() {
  const now = Math.floor(Date.now() / 1000),
    minute = Math.floor(now / 60);
  if (!cached || cached.minute !== minute) cached = { minute, data: fetchTraffic(now) };
  const result = await cached.data;
  return Response.json(result, {
    status: result ? 200 : 503,
    headers: { 'Cache-Control': 'public, max-age=10, s-maxage=30' },
  });
}
