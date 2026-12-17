/** @jest-environment node */

import { GET } from './route';
import { stations } from './boards';

const requests = Object.keys(stations).length;
afterEach(() => {
  jest.restoreAllMocks();
});

it('shares one fetch per board across simultaneous visitors, including Swiss local time and arrivals', async () => {
  const time = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-30T22:11:45Z'));
  const fetcher = jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => Response.json({ stationboard: [] }));
  const replies = await Promise.all([GET(), GET()]);
  expect(fetcher).toHaveBeenCalledTimes(requests);
  const urls = fetcher.mock.calls.map(([url]) => new URL(String(url)));
  expect(
    urls.every(
      (url) =>
        url.hostname === 'transport.opendata.ch' && url.searchParams.get('datetime') === '2026-07-01 00:03',
    ),
  ).toBe(true);
  expect(
    urls
      .filter((url) => url.searchParams.get('type') === 'arrival')
      .map((url) => url.searchParams.get('id')),
  ).toEqual([stations.rail]);
  for (const response of replies) {
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ partial: false, rides: [] });
  }
  time.mockReturnValue(Date.parse('2026-06-30T22:12:05Z'));
  await GET();
  expect(fetcher).toHaveBeenCalledTimes(2 * requests);
});

it('keeps operational boards available if another fails or sends an invalid response', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-17T11:07:00Z'));
  jest
    .spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(Response.json({ error: 'unavailable' }))
    .mockImplementation(async () => Response.json({ stationboard: [] }));
  const response = await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ partial: true, rides: [] });
});

it('returns an outage instead of publishing sample trips as live journeys', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-17T11:08:00Z'));
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null, { status: 503 }));
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toBeNull();
});
