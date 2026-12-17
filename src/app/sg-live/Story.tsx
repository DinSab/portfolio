import { X, ArrowUpRight } from 'lucide-react';
import type { RefObject } from 'react';
import s from './showcase.module.css';

const chapters = [
  [
    'Wo steckt der Bus?',
    'Where is the bus?',
    'Ich wollte auf einer Karte sehen, was gerade in St. Gallen passiert. Wo hat es freie Parkplätze? Wo wird gebaut? Und wie weit ist mein Bus noch vom Bahnhof entfernt?',
    'I wanted one map of what’s happening in St. Gallen. Where can I park? Which streets have roadworks? How far is my bus from the station?',
  ],
  [
    'Zwischen zwei Haltestellen',
    'Between two stops',
    'Ein Fahrplan liefert Zeiten für einzelne Haltestellen. Zieht man eine gerade Linie dazwischen, fährt der Bus durch Häuser. Deshalb lege ich die Halte auf den tatsächlichen Linienverlauf und messe die Strecke entlang jeder Kurve.',
    'A timetable gives you times at individual stops. Draw a straight line between them and the bus cuts through buildings. I match the stops to the actual route and measure distance along every bend.',
  ],
  [
    'Von der Zeit zum Ort',
    'Turning time into position',
    'Mein Python-Backend verarbeitet GTFS-Fahrpläne und berücksichtigt passende Verspätungsprognosen, wenn sie vorliegen. Aus der verstrichenen Fahrzeit berechne ich, wie weit der Bus auf dem Abschnitt gekommen sein dürfte. Die Position bleibt eine Schätzung.',
    'My Python backend reads GTFS timetables and incorporates matching delay predictions when available. From the elapsed travel time I estimate the distance along the route. The position is always an estimate.',
  ],
  [
    'Die Stadt in Bewegung',
    'A city in motion',
    'In SG-Live bringe ich Busse und Züge, Wetter, Parkplätze und Baustellen in einer 3D-Karte zusammen. Diese Miniatur zeigt den Verkehr im Stadtzentrum. Sie verknüpft aktuelle Abfahrten mit vereinfachten Strecken. Wähle eine Liniennummer auf der Karte, um mitzufahren.',
    'SG-Live brings buses, trains, weather, parking and roadworks together on a 3D map. This miniature combines current departures with simplified routes in the city centre. Pick a line number on the map to follow a journey.',
  ],
];

export function Story({
  de,
  dialog,
  close,
}: {
  de: boolean;
  dialog: RefObject<HTMLDialogElement | null>;
  close: () => void;
}) {
  return (
    <dialog
      className={s.dialog}
      ref={dialog}
      aria-labelledby="storyTitle"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget && e.clientX < e.currentTarget.getBoundingClientRect().left)
          dialog.current?.close();
      }}
    >
      <div className={s.sheet}>
        <div className={s.sheetTop}>
          <span className={s.eyebrow}>
            SG-Live &nbsp;/&nbsp; {de ? 'Projekteinblick' : 'Project notes'}
          </span>
          <button
            type="button"
            className={s.round}
            aria-label={de ? 'Schliessen' : 'Close'}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <h2 id="storyTitle">{de ? 'Wie findet der Bus seinen Weg?' : 'How does the bus find its way?'}</h2>
        {chapters.map(([title, en, text, english], i) => (
          <section className={s.chapter} key={title}>
            <small>0{i + 1}</small>
            <h3>{de ? title : en}</h3>
            <p>{de ? text : english}</p>
          </section>
        ))}
        <div className={s.tech}>
          <b>SG-Live</b>
          <p>Next.js · MapLibre · Three.js · Python · FastAPI · GTFS</p>
          <b>{de ? 'Diese Miniatur' : 'This miniature'}</b>
          <p>Next.js · TypeScript · Canvas 2D</p>
        </div>
        <section id="credits" tabIndex={-1} className={s.credits}>
          <h3>{de ? 'Daten & Quellen' : 'Data & credits'}</h3>
          <p>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap contributors <ArrowUpRight />
            </a>{' '}
            · ODbL 1.0
            <br />
            {de
              ? 'Vereinfachte Grundrisse, Strassen und Grünflächen. Gebäudehöhen und Dachformen sind illustrativ.'
              : 'Simplified footprints, streets and green spaces. Building heights and roof shapes are illustrative.'}{' '}
            <a href="/sg-live/altstadt.json" download>
              {de ? 'Kartendaten' : 'Map data'}
            </a>
          </p>
          <p>
            <a href="https://daten.stadt.sg.ch/explore/dataset/ov-vbsg/" target="_blank" rel="noreferrer">
              RIZ Stadt St.Gallen · VBSG <ArrowUpRight />
            </a>{' '}
            ·{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            <br />
            {de
              ? 'Gekürzte, vereinfachte Buslinien und Gleise.'
              : 'Cropped and simplified bus routes and railways.'}{' '}
            <a href="/sg-live/strecken.json" download>
              {de ? 'Streckendaten' : 'Route data'}
            </a>{' '}
            ·{' '}
            <a href="/sg-live/gleise.json" download>
              {de ? 'Gleise (OSM)' : 'Tracks (OSM)'}
            </a>
          </p>
          <p>
            {de ? 'Fahrplandaten' : 'Timetable data'} ·{' '}
            <a href="https://opentransportdata.swiss/" target="_blank" rel="noreferrer">
              opentransportdata.swiss
            </a>{' '}
            via{' '}
            <a href="https://transport.opendata.ch/docs.html" target="_blank" rel="noreferrer">
              transport.opendata.ch
            </a>
            <br />
            {de
              ? 'Die Miniatur aktualisiert die Abfahrten etwa jede Minute. Verspätungen und Gleisänderungen erscheinen, wenn die Datenquelle sie meldet. Positionen beruhen auf Fahrzeiten zwischen Haltestellen und sind keine GPS-Messungen. Vorschau und Simulation laufen beschleunigt.'
              : 'The miniature refreshes departures about once a minute. Delays and platform changes appear when reported. Positions use travel times between stops and are not GPS readings. Previews and simulations run at accelerated speed.'}
          </p>
          <p>
            <a
              href="https://opendatadocs.meteoswiss.ch/a-data-groundbased/a1-automatic-weather-stations"
              target="_blank"
              rel="noreferrer"
            >
              {de ? 'Quelle: MeteoSchweiz' : 'Source: MeteoSwiss'} · SwissMetNet <ArrowUpRight />
            </a>
            <br />
            {de
              ? 'Temperatur und Niederschlag der Station St. Gallen (STG), alle zehn Minuten. Bei Niederschlag zeigt die Vorschau bis 1 °C Schnee, darüber Regen. Ohne aktuelle Messung bleibt sie trocken. Die Wettereffekte lassen sich auch von Hand wählen.'
              : 'Temperature and precipitation at St. Gallen station (STG), updated every ten minutes. The preview depicts precipitation as snow at or below 1 °C, otherwise as rain. Without a recent reading the scene stays dry. You can override the effects manually.'}
          </p>
        </section>
      </div>
    </dialog>
  );
}
