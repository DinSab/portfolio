import type { Metadata, Viewport } from "next";
import Gate from "./Gate";

export const metadata: Metadata = {
  title: "Drawer · Mein Schrank — Din Sabic",
  description: "Dein privater Kleiderschrank mit verschlüsseltem Geräteabgleich.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Page() {
  return <Gate />;
}
