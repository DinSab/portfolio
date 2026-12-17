import { latestReading } from './weather';

const station = 'https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/stg/ogd-smn_stg_t_now.csv';

export async function GET() {
  try {
    const response = await fetch(station, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(5500),
    });
    if (response.ok) {
      const observation = latestReading(await response.text(), Date.now());
      if (observation)
        return Response.json(observation, {
          headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' },
        });
    }
  } catch {
    // The miniature can still run entirely on the bundled map.
  }
  return Response.json(null, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
