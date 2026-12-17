// Approximate solar elevation in St. Gallen. Working in UTC keeps the sky independent
// of the visitor's timezone and avoids jumps at the Swiss daylight saving boundary.
const radians = Math.PI / 180;
const latitude = 47.4248 * radians;
export type LightMode = 'auto' | 'summer' | 'winter';

export function lightMode(value: string | null): LightMode {
  return value === 'summer' || value === 'winter' ? value : 'auto';
}

const zurichTime = new Intl.DateTimeFormat('de-CH', {
  timeZone: 'Europe/Zurich',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function localTime(date: Date) {
  return zurichTime.format(date);
}

export function skyAt(date: Date, mode: LightMode = 'auto') {
  const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000;
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  // NOAA fractional-year approximation for solar declination and equation of time.
  const a = ((2 * Math.PI) / 365) * (day - 0.5);
  const declination =
    0.006918 -
    0.399912 * Math.cos(a) +
    0.070257 * Math.sin(a) -
    0.006758 * Math.cos(2 * a) +
    0.000907 * Math.sin(2 * a) -
    0.002697 * Math.cos(3 * a) +
    0.00148 * Math.sin(3 * a);
  const correction =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(a) -
      0.032077 * Math.sin(a) -
      0.014615 * Math.cos(2 * a) -
      0.040849 * Math.sin(2 * a));
  const hourAngle = ((minutes + correction) / 4 + 9.37445 - 180) * radians;
  const elevation =
    Math.asin(
      Math.sin(latitude) * Math.sin(declination) +
        Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle),
    ) / radians;
  const auto = mode === 'auto';
  const bright = auto ? elevation >= 0 : mode === 'summer';
  const west = Math.sin(hourAngle);
  const phase = elevation < -7 ? 'night' : elevation > 10 ? 'day' : west < 0 ? 'dawn' : 'dusk';
  return {
    bright,
    phase,
    auto,
    warmth: auto ? Math.max(0, 1 - Math.abs(elevation - 2) / 14) : 0,
    west: auto ? west : 0,
  };
}
