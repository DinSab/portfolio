import { useRef, useState } from "react";
import { ArrowUpRight, Download, HardDrive, Upload } from "lucide-react";
import { isSample, type Wardrobe } from "./model";
import { downloadBackup, readBackup, type Photos } from "./store";
import { Modal } from "./ui";
import css from "./drawer.module.css";

type Props = {
  close: () => void;
  data: Wardrobe;
  photos: Photos;
  replace: (data: Wardrobe, photos?: Photos) => Promise<void>;
};

export default function Settings({ close, data, photos, replace }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Awaited<ReturnType<typeof readBackup>>>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const samples = data.pieces.filter(p => isSample(p.id)).length;
  async function handle(task: () => Promise<void>) {
    setError("");
    setBusy(true);
    try { await task(); }
    catch { setError("Das hat nicht geklappt. Prüfe das Backup und den freien Speicherplatz."); }
    finally { setBusy(false); }
  }
  return <Modal title="Einstellungen" close={() => { if (!busy) close(); }}>
    {backup ? <div className={css.stack}>
      <p>Dieses Backup enthält {backup.photos.size === 1 ? "ein eigenes Piece" : backup.photos.size + " eigene Pieces"} und {backup.data.looks.length === 1 ? "ein gespeichertes Outfit" : backup.data.looks.length + " gespeicherte Outfits"}. Beim Wiederherstellen wird der aktuelle Schrank auf diesem Gerät ersetzt.</p>
      <div className={css.actions}>
        <button className={css.secondary} disabled={busy} onClick={() => setBackup(undefined)}>Abbrechen</button>
        <button className={css.primary} disabled={busy} onClick={() => handle(() => replace(backup.data, backup.photos))}>{busy ? "Speichert …" : "Wiederherstellen"}</button>
      </div>
    </div> : <div className={css.stack}>
      <div className={css.info}><HardDrive/><div><b>{photos.size === 1 ? "1 eigenes Piece" : photos.size + " eigene Pieces"} · {data.looks.length === 1 ? "1 gespeichertes Outfit" : data.looks.length + " gespeicherte Outfits"}</b>
        <p>Deine Fotos und Looks liegen in diesem Browser. Wenn du die Websitedaten löschst oder das Gerät wechselst, brauchst du ein Backup.</p></div>
      </div>
      {!!samples && <label className={css.check}>
        <input type="checkbox" disabled={busy} checked={data.demo} onChange={e => { const demo = e.target.checked; void handle(() => replace({ ...data, demo })); }}/>
        {samples} Beispiel-Pieces anzeigen und mitmischen
      </label>}
      <div className={css.actions}>
        <button className={css.primary} disabled={busy} onClick={() => handle(() => downloadBackup(data, photos))}><Download size={17}/>Backup sichern</button>
        <button className={css.secondary} disabled={busy} onClick={() => file.current?.click()}><Upload size={17}/>Importieren</button>
      </div>
      <input type="file" ref={file} hidden accept=".json,application/json" onChange={e => {
        const selected = e.target.files?.[0]; e.target.value = "";
        if (selected) void handle(async () => setBackup(await readBackup(selected)));
      }}/>
      {error && <p role="alert" className={css.danger}>{error}</p>}
      <details>
        <summary>Wie funktioniert der Mixer?</summary>
        <p>Der Mixer kombiniert verfügbare Pieces nach Style und Farbe. Er vergleicht Vorschläge lokal mit deinen gespeicherten Looks und bevorzugt ähnliche Kombinationen und deine Favoriten. Fixiere ein Piece, wenn es beim Mischen bleiben soll.</p>
        <p>Die Bildanalyse nutzt U²-NetP auf deinem Gerät. Kontur und Dateiname liefern Vorschläge für die Kategorie. Du kannst alles anpassen.</p>
      </details>
      {/* ArchiveBoot uses a fresh document for every visit. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className={css.back} href="/">DIN / ARCHIVE <ArrowUpRight size={16}/></a>
    </div>}
  </Modal>;
}
