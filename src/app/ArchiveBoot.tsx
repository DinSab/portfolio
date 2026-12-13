"use client";

import { useEffect, useState } from "react";

const classicAnchors = new Set(["#home", "#chat", "#about", "#experience", "#skills", "#spotify", "#contact"]);

export default function ArchiveBoot() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (classicAnchors.has(window.location.hash)) {
      window.location.replace("/classic" + window.location.hash);
      return;
    }

    // Each visit uses a fresh document. ESM runs the Three.js entry point once.
    import("../archive/main.js").catch(() => setFailed(true));
  }, []);

  if (!failed) return null;
  return (
    <div id="archiveFallback" role="alert">
      <h1>Din Sabic</h1>
      <p>The interactive scene could not load.</p>
      <a href="/classic">View the classic portfolio</a>
    </div>
  );
}
