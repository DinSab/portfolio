export type Reading = { time: number; temperature: number; rain: number };

// MeteoSwiss SwissMetNet, 10-minute UTC observations. Missing precipitation
// must not silently turn into a measured zero.
export function latestReading(csv: string, now: number): Reading | null {
  const [header, ...rows] = csv.trim().split(/\r?\n/);
  const fields = header.split(';');
  const indices = ['station_abbr', 'reference_timestamp', 'tre200s0', 'rre150z0'].map((field) =>
    fields.indexOf(field),
  );
  if (indices.includes(-1)) return null;
  let result: Reading | null = null;
  for (const row of rows) {
    const data = row.split(';');
    const [station, date, celsius, mm] = indices.map((i) => data[i]?.trim());
    if (station !== 'STG' || !celsius || !mm) continue;
    const parts = /^(\d\d)\.(\d\d)\.(\d{4}) (\d\d):(\d\d)$/.exec(date);
    if (!parts) continue;
    const [, d, m, y, h, i] = parts.map(Number);
    const time = Date.UTC(y, m - 1, d, h, i);
    const temperature = Number(celsius),
      rain = Number(mm);
    if (new Date(time).getUTCDate() !== d || h > 23 || i > 59 || m < 1 || m > 12) continue;
    if (time > now || now - time > 75 * 60000 || (result && result.time >= time)) continue;
    if (temperature >= -50 && temperature <= 50 && rain >= 0 && rain < 200) {
      result = { time, temperature, rain };
    }
  }
  return result;
}
