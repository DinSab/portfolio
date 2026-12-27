import { useRef, useState } from "react";
import { ArrowUpRight, Download, LockKeyhole, LogOut, RefreshCw, Upload } from "lucide-react";
import type { Wardrobe } from "./model";
import { downloadBackup, readBackup, type Photos } from "./store";
import { Modal } from "./ui";
import css from "./drawer.module.css";

type Props = {
  close: () => void;
  data: Wardrobe;
  photos: Photos;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  label: string;
  syncing: boolean;
  replace: (data: Wardrobe, photos?: Photos) => Promise<void>;
};

export default function Settings({ close, data, photos, replace, logout, refresh, label, syncing }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Awaited<ReturnType<typeof readBackup>>>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function handle(task: () => Promise<void>) {
    setError("");
    setBusy(true);
    try { await task(); }
    catch { setError("Das hat nicht geklappt. Prüfe das Backup und den freien Speicherplatz."); }
    finally { setBusy(false); }
  }
  return <Modal title="Einstellungen" close={() => { if (!busy) close(); }}>
    {backup ? <div className={css.stack}>
      <p>Dieses Backup enthält {backup.data.pieces.length === 1 ? "ein Piece" : backup.data.pieces.length + " Pieces"} und {backup.data.looks.length === 1 ? "ein gespeichertes Outfit" : backup.data.looks.length + " gespeicherte Outfits"}. Beim Wiederherstellen wird dein Schrank auf allen verbundenen Geräten ersetzt.</p>
      <div className={css.actions}>
        <button className={css.secondary} disabled={busy} onClick={() => setBackup(undefined)}>Abbrechen</button>
        <button className={css.primary} disabled={busy} onClick={() => handle(() => replace(backup.data, backup.photos))}>{busy ? "Speichert …" : "Wiederherstellen"}</button>
      </div>
    </div> : <div className={css.stack}>
      <div className={css.info}><LockKeyhole/><div><b>{label}</b>
        <p>{data.pieces.length === 1 ? "1 Piece" : data.pieces.length + " Pieces"} · {data.looks.length === 1 ? "1 gespeichertes Outfit" : data.looks.length + " gespeicherte Outfits"}</p>
        <p>Fotos, Verfügbarkeit, Favoriten und Outfits werden verschlüsselt abgeglichen. Öffne auf einem neuen Gerät /schrank und scanne den QR-Code aus deiner Schlüsseldatei.</p></div>
      </div>
      <div className={css.actions}>
        <button className={css.secondary} disabled={busy || syncing} onClick={() => handle(refresh)}><RefreshCw size={17}/>Jetzt abgleichen</button>
        <button className={css.secondary} disabled={busy || syncing} onClick={() => handle(logout)}><LogOut size={17}/>Abmelden</button>
      </div>
      <p>Zum erneuten Anmelden brauchst du deinen Schlüssel. Ein Backup enthält deine Fotos und Daten unverschlüsselt.</p>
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
