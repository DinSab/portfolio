import { activeRides, network, position } from '../../../sg-live/traffic';
import { mergeBoards, parseBoard, stations, type Board } from './boards';

const now = Date.parse('2026-12-17T12:00:00Z') / 1000;
function stop(id: string, name: string, x: number, y: number, offset = 0) {
  return {
    station: { id, name, coordinate: { x, y } },
    arrivalTimestamp: now + offset,
    departureTimestamp: now + offset,
  };
}
const bus = stop(stations.bus, 'St. Gallen, Bahnhof', 47.42355, 9.37064);
const market = stop(stations.market, 'St. Gallen, Marktplatz Bohl', 47.4264, 9.37665, 180);
const rail = stop(stations.rail, 'St. Gallen', 47.42396, 9.37004);
const fiden = stop(stations.fiden, 'St. Gallen St. Fiden', 47.438, 9.398, 180);
const trip = { id: 'abc', date: '2026-12-17' };
const east = {
  category: 'B',
  number: '001',
  trip,
  to: 'St. Gallen, Stephanshorn',
  stop: { departureTimestamp: now, platform: 'A' },
  passList: [bus, market],
};
const train = { ...east, number: '1', category: 'S', to: 'Schaffhausen', passList: [rail, fiden] };
function read(board: Board, ...stationboard: unknown[]) {
  return parseBoard({ stationboard }, board, now);
}

it('uses Swiss forecasts, changed platforms and the resulting delay at later stops', () => {
  const [ride] = read('bus', {
    ...east,
    stop: { ...east.stop, delay: 1, prognosis: { departure: '2026-12-17T13:02:00+0100', platform: 'C' } },
  });
  expect(ride).toMatchObject({
    kind: 'bus',
    line: '1',
    track: 'east',
    station: 'Bahnhof',
    to: 'Stephanshorn',
    platform: 'C',
    prediction: true,
    planned: now,
    at: now + 120,
  });
  expect(ride.calls[1].at).toBe(now + 300);
  expect(position(ride, now)).toBeUndefined();
  expect(position(ride, now + 210)?.distance).toBeCloseTo(ride.calls[1].distance / 2);
  expect(position(ride, now + 301)).toBeUndefined();
});

it('distinguishes missing predictions from a reported zero or a delay in minutes', () => {
  const rides = read(
    'bus',
    east,
    { ...east, stop: { ...east.stop, delay: 0 } },
    { ...east, stop: { ...east.stop, delay: 2 } },
  );
  expect(rides.map((r) => [r.at - now, r.prediction])).toEqual([
    [0, false],
    [0, true],
    [120, true],
  ]);
});

it('skips cancellations, wrong stations and departures outside the time window', () => {
  expect(
    read(
      'bus',
      null,
      {},
      train,
      { ...east, cancelled: true },
      { ...east, stop: { departureTimestamp: now + 1801 } },
      { ...east, stop: { departureTimestamp: now - 550 } },
    ),
  ).toEqual([]);
  expect(() => parseBoard({}, 'bus', now)).toThrow('Missing station board');
  expect(read('bus')).toEqual([]);
});

it('keeps unfamiliar services on the board without guessing their path', () => {
  const [ride] = read('bus', { ...east, passList: [bus, stop('other', 'Other', 47.46, 9.43, 180)] });
  expect(ride.track).toBeNull();
  expect(activeRides([ride], now)).toEqual([]);
});

it('clips an outbound train at the edge before it reaches St. Fiden', () => {
  const [ride] = read('rail', train);
  expect(ride).toMatchObject({ line: 'S1', kind: 'train', track: 'eastRail' });
  expect(ride.calls[1].distance).toBe(network.eastRail.length);
  expect(ride.calls[1].at).toBeGreaterThan(now);
  expect(ride.calls[1].at).toBeLessThan(now + 180);
  expect(position(ride, now + 180)).toBeUndefined();
});

it('uses arrival events encoded in departure fields and waits for a through train to leave', () => {
  const incoming = read('arrivals', {
    ...train,
    stop: { departureTimestamp: now - 170, prognosis: { arrival: '2026-12-17T13:07:00+0100' } },
  });
  const [ride] = mergeBoards([incoming, read('rail', train)]);
  expect(ride.calls[0]).toMatchObject({ at: now - 170, leave: now });
  expect(ride.arrived).toBe(true);
  expect(position(ride, now - 171)).toBeUndefined();
  expect(position(ride, now - 160)).toMatchObject({ stopped: true, distance: 0 });
  expect(position(ride, now + 1)?.stopped).toBe(false);
});

it('does not invent an approach for a terminating train', () => {
  const [ride] = mergeBoards([
    read('arrivals', { ...train, stop: { arrivalTimestamp: now }, to: 'St. Gallen', passList: [rail] }),
  ]);
  expect(position(ride, now - 1)).toBeUndefined();
  expect(position(ride, now + 30)).toMatchObject({ stopped: true, next: 'Bahnhof' });
  expect(position(ride, now + 61)).toBeUndefined();
});

it('shows a through bus once during its dwell and switches legs at the departure time', () => {
  const incoming = read('market', {
    ...east,
    stop: { departureTimestamp: now - 200 },
    passList: [market, { ...bus, arrivalTimestamp: now - 60 }],
  });
  const rides = mergeBoards([read('bus', east), incoming]);
  expect(activeRides(rides, now - 30).map((r) => r.track)).toEqual(['marketIn']);
  expect(activeRides(rides, now).map((r) => r.track)).toEqual(['east']);
  expect(activeRides(rides, now + 10).map((r) => r.track)).toEqual(['east']);
});

it('deduplicates onward reports and keeps same-minute stops in geographic order', () => {
  const post = stop('8589609', 'St. Gallen, Poststrasse', 47.4248, 9.3736, 180);
  const theater = stop('8574469', 'St. Gallen, Theater', 47.4265, 9.3811, 240);
  const all = mergeBoards([
    read('bus', { ...east, passList: [bus, post, market, theater] }),
    read('market', { ...east, stop: { departureTimestamp: now + 180 }, passList: [market, theater] }),
  ]);
  expect(all).toHaveLength(1);
  const [, a, b] = all[0].calls;
  expect(a.at).toBeGreaterThan(now);
  expect(a.leave).toBeLessThan(b.at);
  expect(b.at).toBe(now + 180);
});
