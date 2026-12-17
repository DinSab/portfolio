import { act, renderHook, waitFor } from '@testing-library/react';
import { useTraffic } from './useTraffic';
import type { Feed, Ride } from './traffic';

const savedFetch = globalThis.fetch;
const now = Math.floor(Date.now() / 1000);
const bus: Ride = {
  id: 'bus',
  kind: 'bus',
  line: '1',
  station: 'Bahnhof',
  platform: 'B',
  to: 'Stephanshorn',
  track: 'east',
  planned: now,
  at: now,
  prediction: true,
  arrival: false,
  calls: [
    { name: 'Bahnhof', at: now, leave: now, distance: 0 },
    { name: 'Marktplatz', at: now + 150, leave: now + 150, distance: 500 },
  ],
};
const train: Ride = {
  ...bus,
  kind: 'train',
  line: 'IC5',
  id: 'later',
  at: now + 900,
  planned: now + 900,
  track: 'eastRail',
  calls: bus.calls.map((c) => ({ ...c, at: c.at + 900, leave: c.leave + 900 })),
};
const feed: Feed = { updated: now, partial: false, rides: [bus, train] };
const reply = (data: Feed) => ({ ok: true, json: async () => data });

afterEach(() => {
  globalThis.fetch = savedFetch;
});

it('filters the current map and distinguishes a future journey preview from tracking a live bus', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue(reply(feed));
  const { result } = renderHook(() => useTraffic(false));
  await waitFor(() => expect(result.current.visible).toEqual([bus]));
  act(() => result.current.selectRide(bus));
  expect(result.current.tracking).toBe(true);
  expect(result.current.fleet.demo).toBe(false);
  act(() => result.current.changeFilter('train'));
  expect(result.current.visible).toEqual([]);
  expect(result.current.tracking).toBe(false);
  act(() => result.current.selectRide(train));
  expect(result.current.preview).toBe(train);
  expect(result.current.fleet.demo).toBe(true);
  act(() => result.current.changeFilter('all'));
  expect(result.current.preview).toBeUndefined();
  expect(result.current.fleet.rides).toEqual([bus]);
});

it('labels stale data as unavailable and leaves the simulation on a successful retry', async () => {
  globalThis.fetch = jest
    .fn()
    .mockResolvedValueOnce(reply({ ...feed, updated: now - 600 }))
    .mockResolvedValueOnce(reply(feed));
  const { result } = renderHook(() => useTraffic(false));
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.simulated).toBe(true);
  expect(result.current.feed).toBeNull();
  act(() => result.current.toggleDemo());
  await waitFor(() => expect(result.current.failed).toBe(false));
  expect(result.current.simulated).toBe(false);
  expect(result.current.visible).toEqual([bus]);
});

it('keeps a genuine empty board empty outside service hours', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue(reply({ ...feed, rides: [] }));
  const { result } = renderHook(() => useTraffic(false));
  await waitFor(() => expect(result.current.feed).toBeDefined());
  expect(result.current.simulated).toBe(false);
  expect(result.current.fleet.rides).toEqual([]);
});
