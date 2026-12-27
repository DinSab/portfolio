import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, CloudOff, ImagePlus, LoaderCircle, Pin, ScanLine, Trash2, Upload } from "lucide-react";
import { categories, isSample, statuses, styles, usable, type Piece } from "./model";
import { Colours, Modal, Photo, Select, type Source } from "./ui";
import type { Photo as Analysis } from "./photo";
import css from "./drawer.module.css";

type EditorProps = {
  piece?: Piece;
  first: boolean;
  source: Source;
  close: () => void;
  remove: (piece: Piece) => Promise<void>;
  change: (piece: Piece, image?: Blob, hideDemo?: boolean) => Promise<void>;
  pinned: boolean;
  pin: (piece: Piece) => void;
};

export function Editor({ piece, first, source, close, remove, change, pinned, pin }: EditorProps) {
  const [draft, setDraft] = useState(piece);
  const [photo, setPhoto] = useState<Analysis>();
  const [crop, setCrop] = useState(true);
  const [keepDemo, setKeep] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  const [error, setError] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const more = index + 1 < files.length;
  const current = files[index];
  async function processFile(file: File) {
    const controller = new AbortController();
    job.current = controller;
    setError("");
    setBusy(true);
    setPhoto(undefined);
    setDraft(undefined);
    try {
      const { analyse } = await import("./photo");
      const result = await analyse(file, controller.signal);
      setPhoto(result);
      setCrop(!!result.cut);
      const id = "p-" + Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
      setDraft({ id, name: result.name, colour: result.colour, category: result.category,
        status: "Verfügbar", favourite: false, styles: result.styles });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Das Foto konnte nicht geladen werden.");
    } finally {
      setBusy(false);
    }
  }
  function select(list: FileList | null) {
    if (!list?.length) return;
    setFiles(Array.from(list));
    setIndex(0);
    void processFile(list[0]);
  }
  function next() {
    if (!more) return close();
    setIndex(index + 1);
    void processFile(files[index + 1]);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving || !draft || !draft.name.trim() || !draft.styles.length) return;
    setSaving(true);
    await change({ ...draft, name: draft.name.trim() }, crop ? photo?.cut : photo?.original, !piece && first && !keepDemo);
    setSaving(false);
    next();
  }
  const title = piece ? "Piece bearbeiten" : files.length > 1 ? "Piece " + (index + 1) + " von " + files.length : "Piece hinzufügen";
  return <Modal title={title} close={() => { if (!saving) close(); }}>
    {busy ? <div className={css.wait} role="status">
      <LoaderCircle className={css.spinner}/><b>Foto wird lokal analysiert …</b>
      <p>Beim ersten Foto lädt das Gerät das Bildmodell. Dein Foto bleibt hier.</p>
    </div> : !draft ? <div className={css.stack}>
      <input ref={input} type="file" hidden accept="image/*" multiple onChange={e => { select(e.target.files); e.target.value = ""; }}/>
      <button className={css.drop} onClick={() => input.current?.click()} onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); select(e.dataTransfer.files); }}>
        <ImagePlus size={38} strokeWidth={1.5}/><b>Fotos auswählen</b><span>oder hier ablegen · mehrere möglich</span>
      </button>
      {error && <p role="alert" className={css.danger}>{current?.name} · {error}</p>}
      {more && <button className={css.secondary} onClick={next}>Dieses Foto überspringen</button>}
      <div className={css.info}><ScanLine/><div><b>Ein Piece pro Foto</b><p>Fotografiere es möglichst ganz und vor einem ruhigen Hintergrund. Prüfe danach Freistellung, Farbe und Style.</p></div></div>
      <div className={css.info}><CloudOff/><div><b>Nur auf diesem Gerät</b><p>Die Fotos bleiben in diesem Browser. Für die Freistellung werden beim ersten Mal rund 16 MB geladen.</p></div></div>
    </div> : removing ? <div className={css.stack}>
      <p>„{draft.name}“ und alle damit gespeicherten Outfits aus diesem Browser löschen?</p>
      <div className={css.actions}><button className={css.secondary} disabled={saving} onClick={() => setRemoving(false)}>Abbrechen</button>
        <button className={css.destructive} disabled={saving} onClick={async () => { setSaving(true); await remove(draft); close(); }}>Löschen</button>
      </div>
    </div> : <form className={css.stack} onSubmit={submit}>
      <div className={css.editTop}>
        <div className={css.preview}>
          <Photo src={photo ? crop ? photo.cut : photo.original : source(draft.id)} alt={draft.name}/>
        </div>
        <div className={css.fields}>
          <label>Name<input required maxLength={55} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })}/></label>
          <fieldset><legend>Kategorie</legend>
            <Select label="Kategorie" value={draft.category} options={categories} change={category => setDraft({ ...draft, category })}/>
          </fieldset>
          <fieldset><legend>Verfügbarkeit</legend>
            <Select label="Verfügbarkeit" value={draft.status} options={statuses} change={status => setDraft({ ...draft, status })}/>
          </fieldset>
        </div>
      </div>
      {photo?.cut ? <label className={css.check}><input type="checkbox" checked={crop} onChange={e => setCrop(e.target.checked)}/> Hintergrund entfernen</label>
        : photo && <p>Keine zuverlässige Freistellung möglich. Du kannst das Original verwenden.</p>}
      <Colours value={draft.colour} change={colour => { if (colour !== "Alle") setDraft({ ...draft, colour }); }}/>
      <fieldset><legend>Style <span>Mindestens einer</span></legend>
        <div className={css.pills}>{styles.map(s => <button type="button" key={s} aria-pressed={draft.styles.includes(s)}
          onClick={() => setDraft({ ...draft, styles: draft.styles.includes(s) ? draft.styles.filter(x => x !== s) : [...draft.styles, s] })}>{s}</button>)}
        </div>
      </fieldset>
      {piece && piece === draft && usable(piece) && <button type="button" className={css.pinAction} onClick={() => pin(piece)}><Pin size={16}/>{pinned ? "Fixierung lösen" : "Mit diesem Piece kombinieren"}</button>}
      {!piece && first && <label className={css.check}><input type="checkbox" checked={keepDemo} onChange={e => setKeep(e.target.checked)}/> Beispiel-Pieces weiter anzeigen</label>}
      <div className={css.actions}>
        {piece && <button type="button" className={css.icon} aria-label="Piece löschen" onClick={() => setRemoving(true)}><Trash2 size={18}/></button>}
        {more && <button type="button" disabled={saving} className={css.secondary} onClick={next}>Überspringen</button>}
        <button type="submit" className={css.primary} disabled={saving || !draft.name.trim() || !draft.styles.length}>
          {piece ? <Check size={18}/> : <Upload size={17}/>}{piece ? "Speichern" : more ? "Speichern & weiter" : "In den Schrank"}
        </button>
      </div>
      {piece && isSample(piece.id) && <p className={css.muted}>Beispiel-Piece · Du kannst alle Beispiele in den Einstellungen ausblenden.</p>}
    </form>}
  </Modal>;
}
