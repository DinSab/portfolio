"use client";

import { useEffect, useState } from "react";
import { connect, Unauthorized } from "./sync";
import { MergeConflict } from "./merge";
import Drawer from "./Drawer";
import Unlock from "./Unlock";
import css from "./drawer.module.css";

export type SyncState = "syncing" | "offline" | "conflict" | "saved" | "stale";

async function begin(input?: string) {
  const session = await connect(input);
  let status: SyncState = "saved";
  if (session) {
    try { await session.sync(); }
    catch (e) {
      if (e instanceof Unauthorized) {
        session.close();
        throw e;
      }
      status = e instanceof MergeConflict ? "conflict" : "offline";
    }
  }
  return { session, status };
}

export default function Gate() {
  const [current, setCurrent] = useState<Awaited<ReturnType<typeof begin>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    begin().then(result => {
      if (active) setCurrent(result);
      else result.session?.close();
    }).catch(() => {
      if (!active) return;
      setError("Gerät konnte nicht geöffnet werden. Prüfe den Browserspeicher und verbinde dich erneut.");
      setCurrent({ session: null, status: "offline" });
    });
    return () => { active = false; };
  }, []);

  async function open(input: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { setCurrent(await begin(input)); }
    catch (e) {
      setError(e instanceof Unauthorized || (e instanceof Error && e.message.startsWith("Schlüssel"))
        ? e.message : "Verbindung fehlgeschlagen. Prüfe dein Internet und erlaube lokalen Browserspeicher.");
    } finally { setBusy(false); }
  }

  if (!current) return <div className={css.app}><div className={css.loading} aria-label="Schrank wird geöffnet" role="status"/></div>;
  if (!current.session) return <Unlock open={open} busy={busy} error={error}/>;
  return <Drawer session={current.session} initial={current.status}/>;
}
