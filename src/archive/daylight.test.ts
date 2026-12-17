import { lightMode, localTime, skyAt } from './daylight';

it.each([
  ['2026-12-17T01:00Z', 'night', false],
  ['2026-12-17T07:15Z', 'dawn', true],
  ['2026-12-17T11:30Z', 'day', true],
  ['2026-12-17T15:10Z', 'dusk', true],
  ['2026-12-17T15:40Z', 'dusk', false],
  ['2026-12-17T17:00Z', 'night', false],
  ['2026-06-21T17:00Z', 'day', true],
] as const)('uses the St. Gallen horizon at %s', (time, phase, bright) => {
  expect(skyAt(new Date(time))).toMatchObject({ phase, bright, auto: true });
});

it('shows Swiss standard and summer time independently of the browser timezone', () => {
  expect(localTime(new Date('2026-01-01T12:00Z'))).toBe('13:00');
  expect(localTime(new Date('2026-07-01T12:00Z'))).toBe('14:00');
});

it('preserves manual themes and defaults to automatic light', () => {
  expect(lightMode(null)).toBe('auto');
  expect(lightMode('dark')).toBe('auto');
  expect(skyAt(new Date('2026-06-21T12:00Z'), 'winter')).toMatchObject({
    bright: false,
    auto: false,
    warmth: 0,
  });
  expect(skyAt(new Date('2026-12-17T23:00Z'), 'summer')).toMatchObject({
    bright: true,
    auto: false,
    warmth: 0,
  });
});
