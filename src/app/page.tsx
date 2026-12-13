import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata, Viewport } from "next";
import ArchiveBoot from "./ArchiveBoot";
import "../archive/style.css";
import "../archive/director.css";
import "../archive/summer.css";
import "../archive/sillage.css";

export const metadata: Metadata = {
  title: "Din Sabic — DIN / ARCHIVE",
  description: "Software developer in St. Gallen, Switzerland. Explore my projects and experience through five fragrance notes, with an optional narrated tour in English or German.",
  alternates: { canonical: "https://www.din-sabic.ch/" },
};

export const viewport: Viewport = {
  themeColor: "#070707",
  viewportFit: "cover",
};

// Build-time, repository-owned markup. Only the archive runtime mutates this tree.
const stage = readFileSync(join(process.cwd(), "src/archive/stage.html"), "utf8");

export default function Page() {
  return (
    <>
      <link rel="preload" as="image" href="/archive/ds-relief.webp" />
      <div id="archive" dangerouslySetInnerHTML={{ __html: stage }} />
      <ArchiveBoot />
      <noscript>
        <div id="archiveFallback">
          <h1>Din Sabic</h1>
          <p>Software Developer · St. Gallen, Switzerland</p>
          <a href="/classic">Projects and experience</a>
          <a href="https://github.com/DinSab">GitHub</a>
          <a href="https://www.linkedin.com/in/din-sabic/">LinkedIn</a>
        </div>
      </noscript>
    </>
  );
}
