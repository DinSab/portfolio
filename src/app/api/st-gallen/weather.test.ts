import { latestReading } from './weather';

const header = 'station_abbr;reference_timestamp;tre200s0;rre150z0';
const now = Date.parse('2026-12-17T11:05Z');
it('selects the latest complete St. Gallen observation by its UTC time', () => {
  const csv = [
    header,
    'STG;17.12.2026 11:00;-1.2;0.4',
    'STG;17.12.2026 10:50;3.1;0',
    'BER;17.12.2026 11:00;18;1',
    'STG;17.12.2026 11:10;-3;0',
  ].join('\r\n');
  expect(latestReading(csv, now)).toEqual({
    time: Date.parse('2026-12-17T11:00Z'),
    temperature: -1.2,
    rain: 0.4,
  });
});
it.each([
  'STG;17.12.2026 11:00;;0.2',
  'STG;17.12.2026 11:00;9;',
  'STG;17.12.2026 11:00;-999;0',
  'STG;17.12.2026 08:20;9.1;0',
  'STG;17.12.2026 11:10;8.7;0',
  'STG;17.12.2026 11:00;5;-2',
  '<html>Offline</html>',
])('never fabricates weather from %s', (row) => {
  expect(latestReading(header + '\n' + row, now)).toBeNull();
});
it('accepts measured zeroes and reordered data columns', () => {
  expect(
    latestReading('rre150z0;tre200s0;station_abbr;reference_timestamp\n0;0;STG;17.12.2026 11:00', now),
  ).toMatchObject({ rain: 0, temperature: 0 });
});
