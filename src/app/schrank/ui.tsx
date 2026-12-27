import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { ArrowDownUp, Check, ChevronDown, Heart, Pin, X } from "lucide-react";
import { categories, colours, directionOptions, palette, slot, statuses, usable, type Piece, type Status, type Direction, type Colour } from "./model";
import css from "./drawer.module.css";

export function Logo() {
  return (
    // ArchiveBoot requires a fresh document. Avoid prefetch and discard the photo worker.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className={css.brand} href="/" aria-label="Drawer · zurück zum Portfolio" title="Zum Portfolio">
      <svg viewBox="0 0 49 38" width="46" height="36" fill="none" aria-hidden="true">
        <path d="M18.7 9.1a5.9 5.9 0 1 1 9.1 4.95c-2.1 1.37-3.3 2-3.3 4.35M24.5 18.4 4.2 29.2C1.8 30.5 2.8 34 5.5 34h38c2.7 0 3.7-3.5 1.3-4.8L24.5 18.4Z" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M39 2C40.1 7.1 41.9 9 47 10c-5.1 1.1-6.9 3-8 8-1.1-5-3-6.9-8-8 5-1 6.9-2.9 8-8Z" fill="#9873ed"/>
      </svg>
      Drawer
    </a>
  );
}

export function Stars() {
  return <svg width="31" height="31" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
    <path d="M13.6 4C15 12 17.2 15 25 16.4a.76.76 0 0 1 0 1.5c-7.8 1.45-10 4.3-11.4 12.5a.76.76 0 0 1-1.5 0C10.7 22.2 8.4 19.35.7 17.9a.76.76 0 0 1 0-1.5C8.4 15 10.7 12 12.1 4a.76.76 0 0 1 1.5 0ZM25.6.9c.7 3.9 1.7 5.2 5.6 6a.5.5 0 0 1 0 1c-3.9.7-4.9 2.1-5.6 6a.5.5 0 0 1-1 0c-.7-3.9-1.7-5.3-5.6-6a.5.5 0 0 1 0-1c3.9-.8 4.9-2.1 5.6-6a.5.5 0 0 1 1 0Z"/>
  </svg>;
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => { dialog.close(); document.body.style.overflow = scroll; };
  }, []);
  return <dialog ref={ref} aria-labelledby="modal-head" className={css.modal}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.currentTarget === e.target) close(); }}>
    <div className={css.sheet}>
      <div className={css.row}><h2 id="modal-head">{title}</h2>
        <button type="button" className={css.icon} aria-label="Schliessen" onClick={close}><X size={20}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Photo({ src, alt = "", className, lazy }: { src?: Blob | string; alt?: string; className?: string; lazy?: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!src || typeof src === "string") return;
    const url = URL.createObjectURL(src);
    ref.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [src]);
  if (!src) return null;
  // Local, already downscaled blobs and alpha WebPs never go through an image service.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} className={className} src={typeof src === "string" ? src : undefined}
    alt={alt} loading={lazy ? "lazy" : "eager"} draggable="false" decoding="async"/>;
}

export type Source = (id: string) => string | Blob | undefined;
export function StatusControl({ piece, change }: { piece: Piece; change: (status: Status) => void }) {
  return <label className={css.status} data-status={statuses.indexOf(piece.status)}>
    <span/>{piece.status}<ChevronDown size={13} strokeWidth={2.2}/>
    <select aria-label={"Verfügbarkeit von " + piece.name} value={piece.status}
      onChange={e => change(e.target.value as Status)}>
      {statuses.map(s => <option key={s}>{s}</option>)}
    </select>
  </label>;
}

export function Tile({ piece, source, pinned, edit, update, pin }: {
  piece: Piece; source: Source; pinned: boolean; edit: () => void; update: (p: Piece) => void; pin: () => void;
}) {
  return <article className={css.tile} data-pinned={pinned} data-ready={usable(piece)}>
    <button className={css.product} aria-label={piece.name + " bearbeiten"} onClick={edit}>
      {source(piece.id) ? <span className={css.shot}><Photo src={source(piece.id)} lazy/></span> :
        <span className={css.colourTag}><i style={{background: palette[piece.colour]}}/>{piece.colour} · {piece.category}</span>}
      <strong>{piece.name}</strong>
    </button>
    <StatusControl piece={piece} change={status => update({ ...piece, status })}/>
    <button className={css.like} aria-label={piece.name + " als Favorit"} aria-pressed={piece.favourite}
      title={piece.favourite ? "Aus Favoriten entfernen" : "Als Favorit markieren"}
      onClick={() => update({ ...piece, favourite: !piece.favourite })}>
      <Heart size={20} strokeWidth={1.8} fill={piece.favourite ? "currentColor" : "none"}/>
    </button>
    {usable(piece) && <button className={css.pin} aria-label={piece.name + " im Outfit fixieren"} aria-pressed={pinned}
      title={pinned ? "Fixierung lösen" : "Im Outfit fixieren"} onClick={pin}>
      <Pin size={16} fill={pinned ? "currentColor" : "none"}/>
    </button>}
  </article>;
}

export function Collage({ items, source, small = false }: { items: Piece[]; source: Source; small?: boolean }) {
  const filled = items.length > 2;
  const jacket = items.some(p => p.category === "Jacken");
  if (items.some(p => !source(p.id))) {
    return <span className={css.outfitList} data-small={small}>
      {items.map(p => <span key={p.id}>
        {source(p.id) ? <Photo src={source(p.id)}/> : <i style={{ background: palette[p.colour] }}/>}
        <span><b>{p.name}</b><small>{p.colour} · {p.category}</small></span>
      </span>)}
    </span>;
  }
  return <span className={css.collage} data-full={filled} data-layer={jacket} data-small={small}>
    {items.map((p, i) => <span className={css.cut} key={p.id} data-slot={slot(p)}
      style={{ "--order": i } as CSSProperties}>
      <Photo src={source(p.id)} alt={p.name} lazy={small}/>
    </span>)}
    {filled && !small && <>
      <svg className={css.doodle} viewBox="0 0 88 78" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2">
        <path d="M9 5c-7 30 16 45 29 33 10-11-9-20-10-3-2 17 22 30 49 23m-13-8c4 4 10 7 15 7-4 3-8 7-10 12"/>
      </svg>
      <svg className={css.rays} viewBox="0 0 56 48" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3.6">
        <path d="M9 23 15 4M24 30l19-15M32 43l18-3"/>
      </svg>
    </>}
  </span>;
}

export type Filters = { status: Status | "Alle"; style: Direction; colour: Colour | "Alle"; sort: "Standard" | "A–Z" | "Verfügbarkeit" };
export const defaults: Filters = { status: "Alle", style: "Alle Styles", colour: "Alle", sort: "Standard" };
export function filterPieces(pieces: Piece[], filters: Filters, category: string, query: string) {
  const search = query.trim().toLowerCase();
  const result = pieces.filter(p => (category === "Alle" || p.category === category)
    && (filters.status === "Alle" || filters.status === p.status)
    && (filters.style === "Alle Styles" || p.styles.includes(filters.style))
    && (filters.colour === "Alle" || filters.colour === p.colour)
    && [p.name, p.colour, p.category, ...p.styles].join(" ").toLowerCase().includes(search));
  if (filters.sort === "A–Z") result.sort((a, b) => a.name.localeCompare(b.name, "de"));
  if (filters.sort === "Verfügbarkeit") result.sort((a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status));
  return result;
}

export function Select<T extends string>({ value, options, change, label }: {
  value: T; options: readonly T[]; change: (next: T) => void; label: string;
}) {
  return <label className={css.select}>{value}<ChevronDown size={16}/>
    <select value={value} aria-label={label} onChange={e => change(e.target.value as T)}>
      {options.map(s => <option key={s}>{s}</option>)}
    </select>
  </label>;
}

export function Colours({ value, change, all = false }: { value: string; change: (c: Colour | "Alle") => void; all?: boolean }) {
  return <fieldset><legend>Farbe <span>{value}</span></legend><div className={css.swatches}>
    {all && <button type="button" aria-label="Alle Farben" aria-pressed={value === "Alle"} onClick={() => change("Alle")}><X size={14}/></button>}
    {colours.map(c => <button type="button" key={c} style={{ background: palette[c] }}
      aria-label={c} title={c} aria-pressed={c === value} onClick={() => change(c)}>
      {c === value && <Check size={15} color={["Weiss", "Beige", "Gelb", "Offen"].includes(c) ? "black" : "white"}/>}
    </button>)}
  </div></fieldset>;
}

export function FiltersDialog({ current, close, apply }: { current: Filters; close: () => void; apply: (f: Filters) => void }) {
  const [draft, set] = useState(current);
  return <Modal title="Schrank filtern" close={close}>
    <div className={css.stack}>
      <fieldset><legend>Verfügbarkeit</legend><div className={css.pills}>
        {(["Alle", ...statuses] as const).map(s => <button key={s} aria-pressed={draft.status === s} onClick={() => set({ ...draft, status: s })}>{s}</button>)}
      </div></fieldset>
      <fieldset><legend>Style</legend><div className={css.pills}>
        {directionOptions.map(s => <button key={s} aria-pressed={draft.style === s} onClick={() => set({ ...draft, style: s })}>{s}</button>)}
      </div></fieldset>
      <Colours all value={draft.colour} change={colour => set({ ...draft, colour })}/>
      <div className={css.row}><b><ArrowDownUp size={16}/> Sortieren</b>
        <Select label="Sortierung" options={["Standard", "A–Z", "Verfügbarkeit"] as const} value={draft.sort} change={sort => set({ ...draft, sort })}/>
      </div>
      <div className={css.actions}>
        <button className={css.secondary} onClick={() => { apply(defaults); }}>Zurücksetzen</button>
        <button className={css.primary} onClick={() => apply(draft)}>Anwenden</button>
      </div>
    </div>
  </Modal>;
}

export function shownCategories(pieces: Piece[]) {
  return ["Alle", ...categories.filter(s => pieces.some(p => p.category === s))];
}
