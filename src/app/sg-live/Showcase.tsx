'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  TrainFront,
  BusFront,
  ListFilter,
  CloudRain,
  Focus,
  LocateFixed,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Snowflake,
  Sun,
  SunMoon,
} from 'lucide-react';
import { lightMode, localTime, skyAt, type LightMode } from '@/archive/daylight';
import type { Reading } from '../api/st-gallen/weather';
import type { Weather } from './miniature';
import type { City } from './journey';
import { createScene } from './scene';
import { useTraffic } from './useTraffic';
import { Board, Filters, hhmm } from './Board';
import { colour, position, type Ride } from './traffic';
import { Story } from './Story';
import s from './showcase.module.css';

const effects = [
  ['auto', SunMoon, 'Automatisch', 'Automatic'],
  ['dry', Sun, 'Trocken', 'Dry'],
  ['rain', CloudRain, 'Regen', 'Rain'],
  ['snow', Snowflake, 'Schnee', 'Snow'],
] as const;
const stopNames = ['Bahnhof', 'Marktplatz', 'Blumenberg', 'Stiftsbezirk'];
const modes: LightMode[] = ['auto', 'summer', 'winter'];

async function read<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Unavailable');
  return response.json();
}

export default function Showcase({ de, initial }: { de: boolean; initial?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof createScene> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState<Date>();
  const [mode, setMode] = useState<LightMode>('auto');
  const [reading, setReading] = useState<Reading | null>();
  const [weather, setWeather] = useState<Weather | 'auto'>('auto');
  const [playing, setPlaying] = useState(false);
  const board = useRef<HTMLDialogElement>(null);
  const traffic = useTraffic(playing);
  const { selected, tracking, choose, release, fleet, simulated, feed, preview } = traffic;
  const [panel, setPanel] = useState<'board' | 'story' | null>(null);
  const covered = panel !== null;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const ready = status === 'ready';
  const sky = date ? skyAt(date, mode) : { bright: true, west: 0, warmth: 0 };
  const current = reading && date && date.getTime() - reading.time < 75 * 60000 ? reading : null;
  const actual = current?.rain ? (current.temperature <= 1 ? 'snow' : 'rain') : 'dry';
  const effect = weather === 'auto' ? actual : weather;
  const locale = de ? 'de' : 'en';
  const t = (german: string, english: string) => (de ? german : english);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const clock = () => setDate(new Date());
    const preference = () => setPlaying(!motion.matches);
    const measure = () => {
      read<Reading | null>('/api/st-gallen', signal)
        .then((value) => {
          if (!signal.aborted) setReading(value);
        })
        .catch(() => {
          if (!signal.aborted) setReading(null);
        });
    };
    const refresh = () => {
      if (!document.hidden) clock();
    };
    const minute = window.setInterval(refresh, 60000);
    const tenMinutes = window.setInterval(measure, 600000);
    document.addEventListener('visibilitychange', refresh, { signal });
    motion.addEventListener('change', preference, { signal });
    measure();
    Promise.resolve().then(() => {
      if (signal.aborted) return;
      clock();
      let stored = null;
      try {
        stored = localStorage.getItem('din-archive.season');
      } catch {
        /* private browsing */
      }
      setMode(lightMode(initial || stored));
      preference();
    });
    read<City>('/sg-live/altstadt.json', signal)
      .then((city) => {
        if (signal.aborted) return;
        scene.current = createScene(
          canvas.current!,
          Array.from(labels.current!.children) as HTMLElement[],
          city,
          choose,
          release,
        );
        setStatus('ready');
      })
      .catch(() => {
        if (!signal.aborted) setStatus('error');
      });
    return () => {
      controller.abort();
      window.clearInterval(minute);
      window.clearInterval(tenMinutes);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [initial, choose, release]);

  const { bright, warmth, west } = sky;
  useEffect(() => {
    if (ready)
      scene.current?.update({
        weather: effect,
        light: { bright, warmth, west },
        playing,
        fleet,
        following: tracking,
        covered,
      });
  }, [ready, effect, bright, warmth, west, playing, tracking, fleet, covered]);

  function story(credits = false) {
    setPanel('story');
    const sheet = dialog.current!;
    sheet.showModal();
    if (credits) {
      const sources = sheet.querySelector<HTMLElement>('#credits')!;
      sources.scrollIntoView({ block: 'start' });
      sources.focus({ preventScroll: true });
    } else sheet.scrollTop = 0;
  }
  function lighting() {
    const next = modes[(modes.indexOf(mode) + 1) % modes.length];
    setMode(next);
    try {
      localStorage.setItem('din-archive.season', next);
    } catch {
      /* temporary choice */
    }
  }

  const lightLabel =
    t('Licht', 'Lighting') +
    ' · ' +
    (mode === 'auto' ? 'Auto' : mode === 'summer' ? t('Sommer', 'Summer') : t('Winter', 'Winter'));
  const measureLabel = current
    ? 'MeteoSchweiz · ' + localTime(new Date(current.time)) + ' · ' + current.rain + ' mm / 10 min'
    : t('Keine aktuelle Messung', 'No current reading');
  const now = traffic.now;
  const currentStop = selected && !fleet.demo ? position(selected, now) : undefined;
  function openBoard() {
    setPanel('board');
    board.current!.showModal();
    board.current!.scrollTop = 0;
  }
  function reset() {
    scene.current?.overview();
    traffic.reset();
  }
  function change(value: Parameters<typeof traffic.changeFilter>[0]) {
    scene.current?.overview();
    traffic.changeFilter(value);
  }
  function pick(ride: Ride) {
    traffic.selectRide(ride);
  }
  function switchMode() {
    scene.current?.overview();
    traffic.toggleDemo();
  }
  const statusText = preview
    ? t('Vorschau', 'Preview')
    : traffic.failed
      ? t('Offline · Simulation', 'Offline · Simulation')
      : simulated
        ? 'Simulation'
        : !feed
          ? t('Fahrten werden geladen …', 'Loading journeys …')
          : !playing
            ? t('Pausiert', 'Paused')
            : feed.partial
              ? t('Teildaten', 'Partial data')
              : t('Live-Fahrplan', 'Live timetable');
  const journeyLabel =
    selected?.kind === 'train' ? t('Zug verfolgen', 'Follow train') : t('Bus verfolgen', 'Follow bus');
  return (
    <main
      className={s.page}
      lang={locale}
      data-night={!bright}
      data-weather={effect}
      style={{ '--warmth': warmth, '--west': west } as React.CSSProperties}
    >
      <header className={s.header}>
        <a href={'/?lang=' + locale + '#work'} className={s.back}>
          <ArrowLeft /> Din Sabic <span>/</span> Archive
        </a>
        <div className={s.utilities}>
          <button className={s.place} onClick={() => story(true)} title={measureLabel}>
            <i /> St. Gallen <time>{date ? localTime(date) : '–:–'}</time>
            {current && <span>{current.temperature.toFixed(1)} °C</span>}
          </button>
          <button className={s.light} onClick={lighting} aria-label={lightLabel} title={lightLabel}>
            {mode === 'auto' ? <SunMoon /> : bright ? <Sun /> : <Moon />}
          </button>
          <a
            className={s.locale}
            href={'/sg-live?lang=' + (de ? 'en' : 'de') + '&season=' + mode}
            hrefLang={de ? 'en' : 'de'}
            aria-label={de ? 'English' : 'Deutsch'}
          >
            {de ? 'EN' : 'DE'}
          </a>
        </div>
      </header>
      <div className={s.exhibit}>
        <div className={s.intro}>
          <div className={s.eyebrow}>
            <span /> {t('Interaktives Projekt', 'Interactive project')} &nbsp; / &nbsp; 01
          </div>
          <h1>
            St. Gallen <em>Live</em>
          </h1>
          <p>
            {t(
              'Entdecke den St. Galler Stadtverkehr. Wähle einen Bus oder Zug und begleite ihn durch die Innenstadt.',
              'Explore public transport in St. Gallen. Pick a bus or train and follow it through the city.',
            )}
          </p>
          <div className={s.network}>
            <div className={s.fresh} data-live={!!feed && !simulated && !preview && playing}>
              <i />
              {statusText}
              {!fleet.demo && feed && ' · ' + hhmm(feed.updated)}
              {!fleet.demo && feed && <span>{t('Positionen geschätzt', 'Estimated positions')}</span>}
              {preview && (
                <button onClick={reset}>
                  {traffic.failed ? t('Zur Übersicht', 'Overview') : t('Zurück zu Live', 'Back to live')}
                </button>
              )}
              {!preview && simulated && (
                <button onClick={switchMode}>
                  {traffic.failed ? t('Erneut laden', 'Retry') : t('Zu Live', 'Go live')}
                </button>
              )}
            </div>
            <Filters de={de} traffic={traffic} change={change} />
          </div>
          <div className={s.actions}>
            <button className={s.follow} onClick={openBoard} disabled={!ready}>
              <ListFilter />
              {t('Alle Fahrten', 'All journeys')}
            </button>
            <button className={s.story} onClick={() => story()}>
              {t('Zum Projekt', 'The project')}
              <ArrowUpRight />
            </button>
          </div>
        </div>

        <section className={s.map} aria-label={t('Interaktive Stadtkarte', 'Interactive map')}>
          <canvas
            ref={canvas}
            tabIndex={0}
            aria-label={t(
              'Stadtmodell. Mit den Pfeiltasten verschieben, mit Plus und Minus zoomen. Pos1 für die Übersicht.',
              'City model. Pan with arrow keys, zoom with plus and minus. Home resets the view.',
            )}
          />
          <div ref={labels} className={s.pins} data-ready={ready}>
            {stopNames.map((stop, i) => (
              <button
                key={stop}
                disabled={!ready}
                className={i === 3 ? s.abbey : s.stop}
                onClick={() => scene.current?.jump(i)}
              >
                <span>{stop}</span>
              </button>
            ))}
          </div>
          {!ready && (
            <div className={s.load} role="status">
              {status === 'loading' ? (
                t('Die Stadt entsteht …', 'Building the city …')
              ) : (
                <button onClick={() => location.reload()}>
                  <RotateCcw /> {t('Karte erneut laden', 'Reload map')}
                </button>
              )}
            </div>
          )}
          <div className={s.zoom}>
            <button
              aria-label={t('Vergrössern', 'Zoom in')}
              onClick={() => scene.current?.zoomBy(1.45)}
              disabled={!ready}
            >
              <Plus />
            </button>
            <button
              aria-label={t('Verkleinern', 'Zoom out')}
              onClick={() => scene.current?.zoomBy(1 / 1.45)}
              disabled={!ready}
            >
              <Minus />
            </button>
            <button aria-label={t('Karte zentrieren', 'Reset map')} onClick={reset} disabled={!ready}>
              <LocateFixed />
            </button>
          </div>
        </section>
      </div>

      <div className={s.controls}>
        <div className={s.route}>
          <button
            className={s.round}
            disabled={!ready}
            onClick={() => setPlaying(!playing)}
            aria-label={playing ? t('Pausieren', 'Pause') : t('Fortsetzen', 'Play')}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          {selected ? (
            <>
              <button className={s.service} onClick={openBoard}>
                <span className={s.badge} style={{ background: colour(selected) }}>
                  {selected.kind === 'train' ? <TrainFront /> : <BusFront />}
                  {selected.line}
                </span>
                <span>
                  <small>
                    {currentStop
                      ? (currentStop.stopped ? t('Halt', 'At') : t('Nächster Halt', 'Next stop')) +
                        ' · ' +
                        currentStop.next
                      : preview
                        ? t('Vorschau', 'Preview') + ' · ' + hhmm(selected.planned)
                        : 'Simulation'}
                  </small>
                  <b>{selected.to}</b>
                </span>
              </button>
              <button
                className={s.track}
                aria-pressed={tracking}
                onClick={() => (tracking ? reset() : pick(selected))}
              >
                <Focus />
                {tracking ? t('Übersicht', 'Overview') : journeyLabel}
              </button>
            </>
          ) : (
            <button className={s.empty} onClick={openBoard}>
              {!feed
                ? t('Fahrten werden geladen …', 'Loading journeys …')
                : t('Keine Fahrt im Ausschnitt · Abfahrten ansehen', 'No trips in view · View departures')}
            </button>
          )}
        </div>
        <div className={s.weather}>
          <div className={s.weatherText}>
            <small>{t('Wetter', 'Weather')}</small>
            <b>
              {weather === 'auto'
                ? current
                  ? 'MeteoSchweiz · ' + localTime(new Date(current.time))
                  : reading === undefined
                    ? '…'
                    : t('Ohne Messdaten', 'No data')
                : t('Vorschau', 'Preview')}
            </b>
          </div>
          <div className={s.effects} role="group" aria-label={t('Wettereffekte', 'Weather effects')}>
            {effects.map(([name, Icon, german, english]) => (
              <button
                key={name}
                aria-pressed={weather === name}
                aria-label={t(german, english)}
                title={t(german, english)}
                onClick={() => setWeather(name)}
              >
                {name === 'auto' ? 'Auto' : <Icon />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <footer className={s.footer}>
        <span>
          ©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap contributors
          </a>{' '}
          · Stadt St.Gallen · MeteoSchweiz ·{' '}
          <a href="https://opentransportdata.swiss/" target="_blank" rel="noreferrer">
            opentransportdata.swiss
          </a>
        </span>
        <button onClick={() => story(true)}>
          {t('Daten & Quellen', 'Data & credits')} <ArrowUpRight />
        </button>
      </footer>
      <Board
        de={de}
        open={panel === 'board'}
        traffic={traffic}
        dialog={board}
        close={() => setPanel(null)}
        change={change}
        choose={pick}
        switchMode={switchMode}
      />
      <Story de={de} dialog={dialog} close={() => setPanel(null)} />
    </main>
  );
}
