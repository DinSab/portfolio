import type { Metadata, Viewport } from "next";
import Drawer from "./Drawer";

export const metadata: Metadata = {
  title: "Drawer · Mein Schrank — Din Sabic",
  description: "Dein digitaler Kleiderschrank mit lokalem Outfit-Mixer.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Page() {
  return <Drawer />;
}
