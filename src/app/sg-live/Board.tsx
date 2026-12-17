import { useState, type RefObject } from 'react';
import { BusFront, TrainFront, X, ArrowUpRight, Search } from 'lucide-react';
import { localTime } from '@/archive/daylight';
import { colour, type Ride } from './traffic';
import type { Traffic } from './useTraffic';
import s from './showcase.module.css';

export const hhmm = (seconds: number) => localTime(new Date(seconds * 1000));
export function Filters({
  de,
  traffic,
  change,
}: {
  de: boolean;
  traffic: Traffic;
  change: Traffic['changeFilter'];
}) {
  const bus = traffic.active.filter((r) => r.kind === 'bus').length;
  return (
    <div className={s.filters} role="group" aria-label={de ? 'Verkehrsmittel' : 'Transport'}>
      <button aria-pressed={traffic.filter === 'all'} onClick={() => change('all')}>
        {de ? 'Alle' : 'All'}
      </button>
      <button aria-pressed={traffic.filter === 'bus'} onClick={() => change('bus')}>
        <BusFront />
        {de ? 'Busse' : 'Buses'} <span>{bus}</span>
      </button>
      <button aria-pressed={traffic.filter === 'train'} onClick={() => change('train')}>
        <TrainFront />
        {de ? 'Züge' : 'Trains'} <span>{traffic.active.length - bus}</span>
      </button>
    </div>
  );
}
export function Board({
  de,
  open,
  traffic,
  dialog,
  close,
  change,
  choose,
  switchMode,
}: {
  de: boolean;
  open: boolean;
  traffic: Traffic;
  dialog: RefObject<HTMLDialogElement | null>;
  close: () => void;
  change: Traffic['changeFilter'];
  choose: (ride: Ride) => void;
  switchMode: () => void;
}) {
  const [search, setSearch] = useState('');
  const t = (a: string, b: string) => (de ? a : b);
  const { visible, raw, now, simulated, failed, filter, feed } = traffic;
  const match = (r: Ride) =>
    (filter === 'all' || r.kind === filter) &&
    (r.line + ' ' + r.to + ' ' + r.station).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  const current = open ? visible.filter(match) : [];
  const upcoming =
    open && !simulated
      ? raw.filter(
          (r) =>
            r.at > now &&
            !(r.arrival && r.calls.length === 1) &&
            match(r) &&
            !current.some((c) => c.id === r.id && c.track === r.track),
        )
      : [];
  function rows(list: Ride[], active: boolean) {
    return list.map((ride) => {
      const late = Math.round((ride.at - ride.planned) / 60);
      const icon = ride.kind === 'train' ? <TrainFront /> : <BusFront />;
      const platform = ride.platform
        ? ' · ' + (ride.kind === 'train' ? t('Gleis ', 'Track ') : t('Kante ', 'Stand ')) + ride.platform
        : '';
      return (
        <button
          className={s.ride}
          key={ride.id + ride.station + ride.at}
          disabled={!ride.track}
          onClick={() => {
            choose(ride);
            dialog.current?.close();
          }}
        >
          <span className={s.badge} style={{ background: colour(ride) }}>
            {icon}
            {ride.line}
          </span>
          <span className={s.destination}>
            <strong>{ride.to}</strong>
            <small>
              {simulated
                ? 'Simulation'
                : (ride.arrival && ride.calls.length === 1 ? t('Ankunft · ', 'Arrival · ') : '') +
                  ride.station +
                  platform}
            </small>
          </span>
          {!simulated && (
            <span className={s.due}>
              <strong>
                {hhmm(ride.planned)}
                {late !== 0 && (
                  <em>
                    {late > 0 ? '+' : ''}
                    {late}′
                  </em>
                )}
              </strong>
              <small>
                {!ride.track
                  ? t('Nur Fahrplan', 'Board only')
                  : ride.prediction
                    ? t('Prognose', 'Forecast')
                    : t('Fahrplan', 'Timetable')}
              </small>
            </span>
          )}
          {ride.track &&
            (active ? <ArrowUpRight /> : <span className={s.peek}>{t('Vorschau', 'Preview')}</span>)}
        </button>
      );
    });
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="boardTitle"
      className={s.dialog}
      onClick={(e) => {
        if (e.target === e.currentTarget && e.clientX < e.currentTarget.getBoundingClientRect().left)
          dialog.current?.close();
      }}
      onClose={() => {
        setSearch('');
        close();
      }}
    >
      <div className={s.sheet}>
        <div className={s.sheetTop}>
          <span className={s.eyebrow}>
            St. Gallen · {simulated ? 'Simulation' : feed ? hhmm(feed.updated) : '…'}
            {!simulated && feed?.partial && t(' · Teildaten', ' · Partial data')}
          </span>
          <button
            className={s.round}
            aria-label={t('Schliessen', 'Close')}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <h2 id="boardTitle">{t('Alle Fahrten', 'All journeys')}</h2>
        <p className={s.boardNote}>
          {failed
            ? t(
                'Die Live-Daten sind gerade nicht erreichbar. Du siehst Beispielfahrten.',
                'Live data is unavailable. Showing sample trips.',
              )
            : simulated
              ? t('Beispielfahrten mit beschleunigter Zeit.', 'Sample journeys at accelerated speed.')
              : t(
                  'Abfahrten der nächsten 30 Minuten. Wir schätzen die Positionen aus Fahrplan und aktuellen Prognosen. Tippe auf eine Fahrt, um ihr zu folgen.',
                  'Departures in the next 30 minutes. Positions are estimated from timetables and current predictions. Choose a ride to follow it.',
                )}
        </p>
        <div className={s.boardTools}>
          <Filters de={de} traffic={traffic} change={change} />
          <button className={s.modeLink} onClick={switchMode}>
            {failed ? t('Erneut laden', 'Retry') : simulated ? t('Zu Live', 'Go live') : 'Simulation'}
          </button>
        </div>
        <label className={s.search}>
          <Search />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t('Fahrten suchen', 'Find journeys')}
            placeholder={t('Linie, Ziel oder Haltestelle', 'Line, destination or stop')}
          />
        </label>
        <h3 className={s.group}>
          {t('Auf der Karte', 'On the map')} · {current.length}
        </h3>
        {rows(current, true)}
        {!current.length && (
          <p className={s.boardNote}>
            {!feed && !simulated
              ? t('Fahrten werden geladen …', 'Loading journeys …')
              : t(
                  'Gerade keine passenden Fahrten im Ausschnitt.',
                  'No matching journeys in the map area right now.',
                )}
          </p>
        )}
        {!simulated && upcoming.length > 0 && (
          <>
            <h3 className={s.group}>
              {t('Nächste Abfahrten', 'Next departures')} · {upcoming.length}
            </h3>
            {rows(upcoming, false)}
          </>
        )}
        <p className={s.source}>
          {t('Fahrplandaten', 'Timetable data')} ·{' '}
          <a href="https://opentransportdata.swiss/" target="_blank" rel="noreferrer">
            opentransportdata.swiss
          </a>{' '}
          via{' '}
          <a href="https://transport.opendata.ch/" target="_blank" rel="noreferrer">
            transport.opendata.ch
          </a>
        </p>
      </div>
    </dialog>
  );
}
