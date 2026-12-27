import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Modal } from "./ui";
import { newId, palette, type Piece } from "./model";
import { parseList, type Entry } from "./pieceList";
import css from "./drawer.module.css";

type Props = { close: () => void; add: (pieces: Piece[]) => Promise<void> };

export function ListDialog({ close, add }: Props) {
  const [text, setText] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function preview() {
    setError("");
    try { setEntries(parseList(text)); }
    catch (e) { setError((e as Error).message); }
  }
  async function save() {
    setBusy(true);
    await add(entries.map(p => ({ ...p, id: newId() })));
    close();
  }
  return <Modal title={entries.length ? "Vorschau" : "Liste einfügen"} close={() => { if (!busy) close(); }}>
    {entries.length ? <div className={css.stack}>
      <p>Diese Einträge kommen zu deinem Schrank dazu. Du kannst alle Angaben und Fotos später ändern.</p>
      <div className={css.listReview}>{entries.map((p, i) => <div key={i}>
        <i style={{background: palette[p.colour]}}/>
        <div><strong>{p.name}</strong><small>{p.category} · {p.colour} · {p.styles.join(", ")}</small></div>
      </div>)}</div>
      <div className={css.actions}>
        <button className={css.secondary} onClick={() => setEntries([])} disabled={busy}>Zurück</button>
        <button className={css.primary} disabled={busy} onClick={save}><Check size={16}/>{entries.length} {entries.length === 1 ? "Piece" : "Pieces"} hinzufügen</button>
      </div>
    </div> : <div className={css.stack}>
      <p>Schreib jedes Piece auf eine eigene Zeile. Der Schrank schlägt dir Kategorie, Farbe und Style vor.</p>
      <textarea className={css.listText} value={text} onChange={e => { setError(""); setText(e.target.value); }}
        aria-label="Pieces" spellCheck={false} placeholder="Ein Piece pro Zeile" rows={7}/>
      <details><summary>Angaben direkt festlegen</summary>
        <p>Trenne die Felder mit einem senkrechten Strich. Die Reihenfolge ist Name | Kategorie | Farbe | Style. Mehrere Styles kannst du mit Kommas trennen.</p>
      </details>
      {error && <p role="alert" className={css.danger}>{error}</p>}
      <button className={css.primary} disabled={!text.trim()} onClick={preview}>Vorschau <ArrowRight size={17}/></button>
    </div>}
  </Modal>;
}
