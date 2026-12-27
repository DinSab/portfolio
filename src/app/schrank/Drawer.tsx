"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ArrowUpRight, ArrowRight, Bookmark, Check, ChevronDown, Grid2X2, Heart, ImagePlus, ListPlus, LockKeyhole, PenLine,
  Pin, Plus, RefreshCw, Search, Settings as Gear, Shirt, Shuffle,
  SlidersHorizontal, X,
} from "lucide-react";
import {
  conflicts, directionOptions, matches, sameLook, usable, palette,
  type Direction, type Piece, type Wardrobe,
} from "./model";
import { compatibleItems, missing, mix } from "./mixer";
import type { Photos } from "./store";
import { Unauthorized, type Session } from "./sync";
import type { SyncState } from "./Gate";
import { MergeConflict } from "./merge";
import { StaleTab } from "./cache";
import { Collage, defaults, filterPieces, FiltersDialog, Logo, Modal, Photo, shownCategories, Stars, Tile, type Filters } from "./ui";
import { Editor } from "./Editor";
import { ListDialog } from "./ListDialog";
import Settings from "./Settings";
import css from "./drawer.module.css";

const tabs = [
  { name: "Schrank", title: "Mein Schrank", icon: Grid2X2 },
  { name: "Favoriten", title: "Favoriten", icon: Heart },
  { name: "Outfits", title: "Meine Outfits", icon: Bookmark },
] as const;
type Tab = (typeof tabs)[number]["name"];
type Dialog = "editor" | "manual" | "list" | "filters" | "settings" | "outfit" | null;
const itemsIn = (ids: string[], list: Piece[]) => ids.map(id => list.find(p => p.id === id)).filter((p): p is Piece => !!p);

function startLook(w: Wardrobe) {
  return mix({ pieces: w.pieces, style: "Alle Styles", saved: w.looks.map(l => l.ids) });
}

export default function Drawer({ session, initial }: { session: Session; initial: SyncState }) {
  const [data, setData] = useState(session.data);
  const [photos, setPhotos] = useState<Photos>(session.photos);
  const [status, setStatus] = useState(initial);
  const ready = status !== "stale";
  const [error, setError] = useState("");
  const [pending, setPending] = useState(0);
  const syncing = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const localWrites = useRef(0);
  const [tab, setTab] = useState<Tab>("Schrank");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [editing, setEditing] = useState<Piece>();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [category, setCategory] = useState("Alle");
  const [filters, setFilters] = useState<Filters>(defaults);
  const [direction, setDirection] = useState<Direction>("Alle Styles");
  const [outfit, setOutfit] = useState<string[]>(() => startLook(session.data));
  const [pins, setPins] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mixer = useRef<HTMLElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);

  async function logout() {
    await session.logout();
    channel.current?.postMessage("logout");
    location.reload();
  }

  async function refresh(prefer?: "local" | "remote") {
    if (syncing.current || localWrites.current || !ready || (status === "conflict" && !prefer)) return;
    syncing.current = true;
    if (session.dirty || prefer) setStatus("syncing");
    try {
      await session.sync(prefer);
      if (localWrites.current) return;
      if (session.data !== data) {
        setData(session.data);
        setPhotos(session.photos);
        const list = session.data.pieces;
        if (outfit.some(id => !list.some(p => p.id === id && usable(p))) || !outfit.length) {
          generate(session.data, direction, pins);
        }
      }
      setStatus(session.dirty ? "syncing" : "saved");
    } catch (e) {
      if (e instanceof Unauthorized) await logout();
      else setStatus(e instanceof MergeConflict ? "conflict" : e instanceof StaleTab ? "stale" : "offline");
    } finally { syncing.current = false; }
  }
  const poll = useEffectEvent(() => {
    if (!document.hidden && (!dialog || dialog === "settings")) void refresh();
  });
  const receive = useEffectEvent((event: MessageEvent) => {
    if (event.data === "logout" || (!dialog && !pending && !session.dirty)) location.reload();
    else setStatus("stale");
  });
  useEffect(() => {
    // A phone left unlocked or an idle desktop tab shouldn't use up the
    // entire private storage read allowance. Resume immediately on activity.
    const idle = 180_000;
    let activity = Date.now();
    let checked = activity;
    const check = () => { checked = activity = Date.now(); poll(); };
    const resume = () => {
      if (Date.now() - activity > idle) check();
      else activity = Date.now();
    };
    const show = (e: PageTransitionEvent) => { if (e.persisted) location.reload(); };
    const interval = setInterval(() => {
      const now = Date.now();
      if (now - activity <= idle || now - checked >= 900_000 || session.dirty) {
        checked = now;
        poll();
      }
    }, 30000);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    window.addEventListener("pageshow", show);
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    window.addEventListener("scroll", resume, { passive: true });
    document.addEventListener("visibilitychange", check);
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("drawer");
      channel.current.onmessage = event => receive(event);
    }
    return () => {
      clearInterval(interval);
      clearTimeout(timer.current);
      channel.current?.close();
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      window.removeEventListener("pageshow", show);
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      window.removeEventListener("scroll", resume);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session]);

  const wardrobe = data.pieces;
  const available = wardrobe.filter(usable);
  const looks = data.looks.filter(l => l.ids.every(id => wardrobe.some(p => p.id === id)));
  const pool = tab === "Favoriten" ? wardrobe.filter(p => p.favourite) : wardrobe;
  const categories = shownCategories(wardrobe);
  const active = categories.includes(category) ? category : "Alle";
  const results = filterPieces(pool, filters, active, query);
  const count = tab === "Outfits" ? looks.length : results.length;
  const applied = (Object.keys(filters) as (keyof Filters)[]).filter(key => defaults[key] !== filters[key]).length;
  const current = itemsIn(outfit, available);
  const needs = missing(current);
  const saved = looks.some(l => sameLook(l.ids, outfit));
  const label = {
    syncing: "Synchronisiert …", saved: "Privat synchronisiert", offline: "Abgleich ausstehend",
    stale: "Neu laden", conflict: "Änderungen prüfen",
  }[status];
  const source = (id: string) => photos.get(id);
  const close = () => setDialog(null);

  function notify(text: string) {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(""), 3000);
  }

  async function save(next: Wardrobe, changed?: Photos, replace = false) {
    // In-place toggles can update immediately, but confirmations, editor close
    // and collection changes wait for the whole transaction to commit.
    const optimistic = !changed && next.pieces.length === data.pieces.length;
    if (optimistic) setData(next);
    setPending(n => n + 1);
    localWrites.current++;
    try {
      await session.write(next, changed, replace);
    } catch (e) {
      setData(session.data);
      if (e instanceof StaleTab) setStatus("stale");
      else setError("Änderungen nicht gespeichert. " + (e as Error).message);
      return false;
    } finally {
      localWrites.current--;
      setPending(n => n - 1);
    }
    setError("");
    if (!optimistic) setData(next);
    if (replace || changed || next.pieces.length < data.pieces.length) {
      const updated = replace ? new Map<string, Blob>() : new Map(photos);
      for (const id of updated.keys()) if (!next.pieces.some(p => p.id === id)) updated.delete(id);
      changed?.forEach((image, id) => updated.set(id, image));
      setPhotos(updated);
    }
    if (!localWrites.current) {
      channel.current?.postMessage("changed");
      void refresh();
    }
    return true;
  }

  function resetFilters() {
    setQuery(""); setSearching(false); setFilters(defaults); setCategory("Alle");
  }

  function switchTab(name: Tab) {
    setMessage(""); setTab(name); resetFilters();
  }

  function openEditor(piece?: Piece) {
    setEditing(piece); setDialog("editor");
  }

  function generate(base: Wardrobe, style: Direction, fixed: string[], previous: string[] = [], avoid?: string) {
    setMessage("");
    const pieces = base.pieces;
    const validPins = fixed.filter(id => pieces.some(p => p.id === id && usable(p) && matches(p, style)));
    const next = mix({ pieces, pins: validPins, style, previous, saved: base.looks.map(l => l.ids), avoid });
    setPins(validPins); setDirection(style); setOutfit(next);
    return next;
  }

  function remix() {
    const next = generate(data, direction, pins, outfit);
    if (sameLook(outfit, next)) notify(pins.length ? "Löse eine Fixierung für mehr Kombinationen." : "Keine weitere Kombination für diesen Style.");
  }

  async function addList(pieces: Piece[]) {
    const next = { ...data, pieces: [...pieces, ...data.pieces] };
    const written = await save(next);
    switchTab("Schrank");
    generate(next, "Alle Styles", []);
    if (written) notify(pieces.length === 1 ? "Piece hinzugefügt" : pieces.length + " Pieces hinzugefügt");
  }

  async function changePiece(p: Piece, image?: Blob) {
    const prior = data.pieces.find(x => x.id === p.id);
    const next = {
      ...data,
      pieces: prior ? data.pieces.map(x => x.id === p.id ? p : x) : [p, ...data.pieces],
    };
    const done = save(next, image ? new Map([[p.id, image]]) : undefined);
    if (!prior) {
      switchTab("Schrank");
      generate(next, "Alle Styles", [p.id], []);
      setPins([]);
    } else if (prior.status !== p.status || prior.category !== p.category || prior.styles !== p.styles) {
      const compatible = usable(p) && matches(p, direction) && p.category === prior.category;
      // Changing a status should only replace a missing slot, not reshuffle a chosen outfit.
      const keep = outfit.filter(id => id !== p.id || compatible);
      if (keep.length !== outfit.length || needs.length || !outfit.length) {
        generate(next, direction, keep);
        setPins(pins.filter(id => keep.includes(id)));
      }
    }
    const written = await done;
    if (!prior && written) notify(p.name + " hinzugefügt");
  }

  async function remove(p: Piece) {
    const next = { ...data, pieces: data.pieces.filter(x => x.id !== p.id), looks: data.looks.filter(l => !l.ids.includes(p.id)) };
    const written = await save(next);
    generate(next, direction, pins);
    if (written) notify("Piece gelöscht");
  }

  function togglePin(p: Piece) {
    if (!usable(p)) return;
    if (pins.includes(p.id)) {
      setPins(pins.filter(id => p.id !== id));
      notify("Fixierung gelöst");
    } else {
      const style = matches(p, direction) ? direction : "Alle Styles";
      const fixed = itemsIn(pins, available).filter(x => !conflicts(x, p)).map(x => x.id);
      if (outfit.includes(p.id)) setPins([...fixed, p.id]);
      else generate(data, style, [...fixed, p.id]);
      notify(p.name + " fixiert");
    }
    if (dialog === "editor") {
      close();
      mixer.current?.scrollIntoView({ block: "nearest" });
    }
  }

  function replaceOne(id: string) {
    const rest = outfit.filter(x => x !== id);
    const next = mix({ pieces: wardrobe, style: direction, pins: rest, previous: outfit, saved: looks.map(l => l.ids), avoid: id });
    if (next.includes(id)) return notify("Kein passender Ersatz verfügbar.");
    setOutfit(next);
  }

  async function bookmark(ids: string[], style: Direction) {
    if (!ids.length) return;
    const exists = data.looks.some(l => sameLook(l.ids, ids));
    const written = await save({ ...data, looks: exists ? data.looks.filter(l => !sameLook(l.ids, ids)) : [{ ids, style }, ...data.looks] });
    if (written) notify(exists ? "Aus deinen Outfits entfernt" : "Outfit gespeichert");
  }

  async function restore(next: Wardrobe, images?: Photos) {
    const written = await save(next, images, !!images);
    if (!written) { close(); return; }
    setPins([]); setDirection("Alle Styles"); setOutfit(startLook(next));
    switchTab("Schrank"); close();
    if (images && written) notify("Schrank wiederhergestellt");
  }

  const bookmarkButton = <button className={css.bookmark} disabled={!outfit.length}
    aria-label={saved ? "Outfit entfernen" : "Outfit speichern"} title={saved ? "Outfit entfernen" : "Outfit speichern"}
    aria-pressed={saved} onClick={() => bookmark(outfit, direction)}>
    <Bookmark size={21} fill={saved ? "currentColor" : "none"}/>
  </button>;

  return <div className={css.app} lang="de" aria-busy={pending > 0}>
    <header className={css.header}>
      <div className={css.bar}>
        <Logo/>
        <nav aria-label="Schranknavigation">
          {tabs.map(({ name, icon: Icon }) => <button key={name} aria-current={tab === name ? "page" : undefined}
            onClick={() => switchTab(name)}><Icon size={18} strokeWidth={1.9}/>{name}</button>)}
        </nav>
        <div className={css.tools}>
          <button className={css.settings} onClick={() => setDialog("settings")} aria-label="Einstellungen" title="Einstellungen" disabled={!ready}><Gear size={21}/></button>
          <button className={css.primary} aria-label="Piece hinzufügen" onClick={() => openEditor()} disabled={!ready}><Plus size={20}/><span>Piece <span>hinzufügen</span></span></button>
        </div>
      </div>
    </header>
    {error && <p role="alert" className={css.warning}>{error}</p>}
    {status === "stale" && <div className={css.warning} role="alert">Ein anderer Tab hat den Schrank geändert.
      <button onClick={() => location.reload()}>Neu laden</button></div>}
    {status === "offline" && <div className={css.warning} role="status">Abgleich ausstehend. Lokale Änderungen bleiben verschlüsselt gespeichert.
      <button onClick={() => refresh()}>Erneut versuchen</button></div>}
    {status === "conflict" && <div className={css.warning} role="alert">Dasselbe Piece oder Outfit wurde unterschiedlich geändert. Welche Version soll beim Konflikt gelten?
      <button onClick={() => refresh("local")}>Dieses Gerät</button>
      <button onClick={() => refresh("remote")}>Anderes Gerät</button></div>}
    {!ready ? null :
    <main className={css.main} data-start={!wardrobe.length}>
      <section className={css.inventory} aria-label="Sammlung">
        <div className={css.heading}>
          <h1>{tabs.find(t => t.name === tab)?.title}<span>{count}</span></h1>
          {tab !== "Outfits" && !!wardrobe.length && <div className={css.tools}>
            <button className={css.searchButton} aria-label="Suchen" aria-pressed={searching} onClick={() => {
              if (searching) { setQuery(""); setSearching(false); }
              else { setSearching(true); requestAnimationFrame(() => searchBox.current?.focus()); }
            }}>{searching ? <X/> : <Search/>}</button>
            <button className={css.filter} aria-label="Filter" data-active={applied > 0} onClick={() => setDialog("filters")}>
              <SlidersHorizontal size={17}/><span>Filter</span>{applied > 0 && <small>{applied}</small>}
            </button>
          </div>}
        </div>
        {tab !== "Outfits" && !!wardrobe.length && <>
          {searching && <label className={css.searchBox}><Search size={18}/><input ref={searchBox} value={query} type="search" placeholder="Name, Farbe oder Style suchen"
            onKeyDown={e => { if (e.key === "Escape") { setQuery(""); setSearching(false); } }} onChange={e => setQuery(e.target.value)}/></label>}
          <div className={css.categories}>
            {categories.map(c => <button key={c} aria-pressed={active === c} onClick={() => setCategory(c)}>{c}</button>)}
          </div>
          {!!results.length && <div className={css.grid}>{results.map(p => <Tile key={p.id} piece={p} source={source} edit={() => openEditor(p)}
            pinned={pins.includes(p.id)} pin={() => togglePin(p)} update={changePiece}/>)}</div>}
        </>}
        {tab === "Outfits" && !!looks.length && <div className={css.savedGrid}>
          {looks.map((look, i) => {
            const pieces = itemsIn(look.ids, wardrobe);
            const valid = compatibleItems(pieces, look.style);
            const blocked = pieces.length - valid.length;
            return <article className={css.saved} key={look.ids.join("-")}>
              <button className={css.savedOpen} onClick={() => {
                setPins([]);
                if (blocked) {
                  generate(data, look.style, valid.map(p => p.id)); setPins([]);
                  notify("Nur passende, verfügbare Pieces übernommen");
                } else { setOutfit(look.ids); setDirection(look.style); }
                setDialog("outfit");
              }}>
                <Collage small items={pieces} source={source}/>
                <strong>{look.style === "Alle Styles" ? "Outfit " + (looks.length - i) : look.style}</strong>
                <span>{blocked ? blocked + " nicht verfügbar · Alternativen" : pieces.length + (pieces.length === 1 ? " Piece" : " Pieces") + " · Öffnen"}</span>
              </button>
              <button className={css.like} aria-label="Gespeichertes Outfit entfernen" onClick={() => bookmark(look.ids, look.style)}><Bookmark size={18} fill="currentColor"/></button>
            </article>;
          })}
        </div>}
        {!wardrobe.length && tab === "Schrank" ? <div className={css.welcome}>
          <h2>Wie möchtest du starten?</h2>
          <button onClick={() => setDialog("list")}><ListPlus/><span><b>Liste einfügen</b><small>Mehrere Pieces auf einmal eintragen</small></span><ArrowRight/></button>
          <button onClick={() => { setEditing(undefined); setDialog("manual"); }}><PenLine/><span><b>Ohne Foto</b><small>Ein Piece anlegen und später ein Foto ergänzen</small></span><ArrowRight/></button>
          <button onClick={() => openEditor()}><ImagePlus/><span><b>Mit Foto</b><small>Auf deinem Gerät freistellen und Farben erkennen</small></span><ArrowRight/></button>
        </div> : !count && <div className={css.empty}>
          {tab === "Outfits" ? <><Bookmark/><h2>Noch keine Outfits</h2><p>Speichere einen Look mit dem Lesezeichen im Mixer.</p></>
              : !pool.length ? <><Heart/><h2>Noch keine Favoriten</h2><p>Markiere deine Lieblingsstücke mit einem Herz.</p></>
                : <><Search/><h2>Keine Treffer</h2><button className={css.secondary} onClick={resetFilters}>Alle Filter zurücksetzen</button></>}
        </div>}
      </section>
      <aside ref={mixer} className={css.sidebar} aria-label="Outfit-Mixer">
        <div className={css.mixer}>
          <div className={css.row}>
            <h2><Stars/>Outfit-Mixer</h2>
            {!!wardrobe.length && bookmarkButton}
          </div>
          {!wardrobe.length ? <div className={css.firstLook}>
            <h3>Dein erster Look</h3>
            <p>Trag ein Oberteil, eine Hose und Schuhe ein. Der Mixer kombiniert deine verfügbaren Pieces nach Farbe und Style. Das geht auch ohne Fotos.</p>
          </div> : current.length > 0 ? <button className={css.stage} onClick={() => { setMessage(""); setDialog("outfit"); }} aria-label="Outfit ansehen" title="Outfit ansehen und Pieces wechseln">
            <Collage items={current} source={source}/>
            <span className={css.inspect}>{current.length} {current.length === 1 ? "Piece" : "Pieces"} <ArrowUpRight size={15}/></span>
          </button> : <div className={css.empty}><Shirt/><h3>Keine passenden Pieces</h3>
            <p>{available.length ? "Wähle einen anderen Style." : "Füge Pieces hinzu oder markiere sie als verfügbar."}</p>
            {!!available.length && <button className={css.secondary} onClick={() => generate(data, "Alle Styles", [])}>Alle Styles</button>}
          </div>}
          {!!pins.length && <button className={css.unpin} onClick={() => setPins([])}><Pin size={13}/>{pins.length} fixiert <X size={13}/></button>}
          {!!wardrobe.length && <div className={css.mixActions}>
            <label className={css.styleSelect}>{direction}<ChevronDown size={17}/>
              <select value={direction} aria-label="Outfit-Style" onChange={e => generate(data, e.target.value as Direction, pins)}>
                {directionOptions.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
            <button className={css.primary} onClick={remix} disabled={!current.length}><Shuffle size={19}/>Neu mixen</button>
          </div>}
        </div>
        <div className={css.footnote}>
          <button onClick={() => setDialog("settings")}>{pending ? "Speichert …" : <><LockKeyhole size={15}/>{label}</>}</button>
          {!!wardrobe.length && <button onClick={() => { switchTab("Schrank"); setFilters({ ...defaults, status: "Verfügbar" }); }}><i/>{available.length} verfügbar</button>}
        </div>
      </aside>
    </main>}
    {dialog === "filters" && <FiltersDialog current={filters} close={close} apply={value => { setFilters(value); close(); }}/>}
    {dialog === "list" && <ListDialog close={close} add={addList}/>}
    {(dialog === "editor" || dialog === "manual") && <Editor piece={editing} close={close} manual={dialog === "manual"} openList={() => setDialog("list")} remove={remove} source={source}
      change={changePiece} pinned={!!editing && pins.includes(editing.id)} pin={togglePin}/>}
    {dialog === "settings" && <Settings close={close} data={data} photos={photos} replace={restore}
      label={label} logout={logout} refresh={() => refresh()} syncing={status === "syncing" || pending > 0}/>}
    {dialog === "outfit" && <Modal title="Dein Outfit" close={close}>
      <div className={css.stack}>
        {!current.length ? <p>Kein Piece für diesen Look ist aktuell verfügbar. Wähle einen anderen Style oder ändere die Verfügbarkeit im Schrank.</p>
          : needs.length > 0 && <p>Für einen vollständigen Look {needs.length === 1 ? "fehlt" : "fehlen"} noch {new Intl.ListFormat("de").format(needs)}.</p>}
        <div className={css.lines}>{current.map(p => <div className={css.line} key={p.id}>
          <button className={css.itemName} onClick={() => openEditor(p)}>{source(p.id) ? <Photo src={source(p.id)}/> : <i style={{background:palette[p.colour]}}/>}<span><strong>{p.name}</strong><small>{p.colour} · {p.category}</small></span></button>
          <button className={css.icon} title="Fixieren" aria-label={p.name + " fixieren"} aria-pressed={pins.includes(p.id)} onClick={() => togglePin(p)}><Pin size={17}/></button>
          <button className={css.icon} title="Austauschen" aria-label={p.name + " austauschen"} disabled={pins.includes(p.id)} onClick={() => replaceOne(p.id)}><RefreshCw size={17}/></button>
        </div>)}</div>
        {!!current.length && <p>Fixiere Pieces, die bleiben sollen. Mit dem Kreispfeil tauschst du ein einzelnes Piece aus.</p>}
        <div className={css.actions}>
          <button className={css.secondary} disabled={!current.length} onClick={remix}><Shuffle size={17}/>Neu mixen</button>
          <button className={css.primary} disabled={!current.length} onClick={() => bookmark(outfit, direction)}>{saved ? <Check size={17}/> : <Bookmark size={17}/>}{saved ? "Gespeichert" : "Speichern"}</button>
        </div>
        {message && <span role="status" className={css.feedback}>{message}</span>}
      </div>
    </Modal>}
    {!dialog && message && <div role="status" className={css.toast}>{message}</div>}
  </div>;
}
