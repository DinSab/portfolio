"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowRight, FileKey2, LockKeyhole, ScanQrCode } from "lucide-react";
import { Logo, Modal } from "./ui";
import css from "./drawer.module.css";
import style from "./unlock.module.css";

type Props = { open: (key: string) => void; busy: boolean; error: string };

function Scanner({ close, submit, fail }: {
  close: () => void; submit: (key: string) => void; fail: (message: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const finish = useEffectEvent(submit);
  const report = useEffectEvent(fail);
  const dismiss = useEffectEvent(close);
  useEffect(() => {
    const player = video.current!;
    let active = true;
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    function stop() {
      active = false;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      stream = undefined;
      player.srcObject = null;
    }
    function hide() {
      if (document.hidden) { stop(); dismiss(); }
    }
    async function start() {
      const { default: decode } = await import("jsqr");
      if (!active) return;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      if (!active) return stop();
      player.srcObject = stream;
      await player.play();
      if (!active) return;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 480;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Canvas");
      // Match the square preview. Keep camera frames on this device.
      function scan() {
        if (!active) return;
        const { videoWidth: w, videoHeight: h } = player;
        const side = Math.min(w, h);
        if (side && player.readyState >= 2) {
          context!.drawImage(player, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 480, 480);
          const key = decode(context!.getImageData(0, 0, 480, 480).data, 480, 480)?.data.trim();
          if (key) {
            stop();
            if (!/^(?:[A-Z2-7]{4}-?){7}[A-Z2-7]{4}$/i.test(key)) return report("Das ist kein Drawer-Code. Scanne deinen persönlichen QR-Code.");
            return finish(key);
          }
        }
        timer = window.setTimeout(scan, 180);
      }
      scan();
    }
    document.addEventListener("visibilitychange", hide);
    start().catch(() => {
      if (!active) return;
      stop();
      report("Die Kamera ist nicht verfügbar. Erlaube den Kamerazugriff oder gib deinen Schlüssel ein.");
    });
    return () => { document.removeEventListener("visibilitychange", hide); stop(); };
  }, []);
  return <Modal title="QR-Code scannen" close={close}>
    <video ref={video} className={style.camera} playsInline muted aria-label="Kameravorschau"/>
    <p>Halte den QR-Code mittig ins Bild. Die Kamera liest ihn direkt auf diesem Gerät.</p>
  </Modal>;
}

export default function Unlock({ open, busy, error }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState("");
  function fail(text: string) {
    setScanning(false);
    setMessage(text);
  }
  function submit(value: string) {
    setScanning(false);
    setMessage("");
    if (input.current) input.current.value = "";
    open(value.trim());
  }
  async function read(selected: File) {
    const invalid = "Wähle die HTML- oder Textdatei mit deinem persönlichen Drawer-Schlüssel.";
    if (!selected.size || selected.size > 100 * 1024) return fail(invalid);
    setReading(true);
    try {
      const text = (await selected.text()).trim();
      // Never render or execute an imported file.
      if (/^<!doctype html>/i.test(text)) {
        const key = text.match(/<meta name="drawer-key" content="([A-Z2-7-]{39})">/)?.[1];
        if (!key) return fail(invalid);
        return submit(key);
      }
      if (selected.size > 256) return fail(invalid);
      submit(text);
    }
    catch { fail("Die Schlüsseldatei lässt sich nicht lesen. Gib deinen Schlüssel direkt ein."); }
    finally { setReading(false); }
  }
  return <div className={css.app + " " + style.screen} lang="de">
    <header className={css.header}>
      <div className={css.bar + " " + style.bar}>
        <Logo/>
        <span><LockKeyhole size={15} aria-hidden="true"/>Privater Bereich</span>
      </div>
    </header>
    <main className={style.panel} aria-busy={busy || reading}>
      <svg className={style.art} viewBox="0 0 144 108" fill="none" aria-hidden="true">
        <ellipse cx="72" cy="58" rx="63" ry="42" fill="var(--lilac)" transform="rotate(-13 72 58)"/>
        <g stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" transform="rotate(-9 72 57)">
          <rect x="42" y="22" width="60" height="66" rx="6" fill="#fff"/>
          <path d="M72 23v64M50 89v4m44-4v4M65 48v9m14-9v9"/>
          <rect x="79" y="65" width="29" height="23" rx="5" fill="#ad91f7"/>
          <path d="M86 64v-4a7.5 7.5 0 0 1 15 0v4m-7.5 11v4"/>
        </g>
        <path d="M116 5q1 12 12 13-11 1-12 13-1-12-12-13 11-1 12-13ZM27 57q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Z" fill="#8859df"/>
      </svg>
      <h1>Schrank öffnen</h1>
      <p>Verbinde dieses Gerät einmal mit deinem persönlichen Schlüssel.</p>
      <form autoComplete="off" onSubmit={e => { e.preventDefault(); submit(input.current!.value); }}>
        <fieldset disabled={busy || reading || scanning}>
          <button type="button" className={css.primary} onClick={() => setScanning(true)}>
            <ScanQrCode size={20} aria-hidden="true"/>QR-Code scannen
          </button>
          <button type="button" className={css.secondary} onClick={() => file.current?.click()}>
            <FileKey2 size={19} aria-hidden="true"/>Schlüsseldatei öffnen
          </button>
          <input ref={file} type="file" hidden accept=".html,.txt,text/html,text/plain" onChange={e => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (selected) void read(selected);
          }}/>
          <label className={style.divider} htmlFor="drawer-key">oder Schlüssel eingeben</label>
          <div className={style.field}>
            <input ref={input} id="drawer-key" type="password" autoComplete="off" spellCheck={false}
              autoCapitalize="none" maxLength={64} required placeholder="Dein Schlüssel" aria-label="Persönlicher Schlüssel"/>
            <button className={css.primary} aria-label="Verbinden" title="Verbinden"><ArrowRight size={20}/></button>
          </div>
        </fieldset>
      </form>
      {busy || reading ? <p role="status">Gerät wird verbunden …</p> :
        (message || error) && <p role="alert">{message || error}</p>}
      <p className={style.hint}>Nur auf eigenen Geräten verbinden. Dieser Browser bleibt bis zur Abmeldung verbunden.</p>
    </main>
    {scanning && <Scanner close={() => setScanning(false)} submit={submit} fail={fail}/>}
  </div>;
}
