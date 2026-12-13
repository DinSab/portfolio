import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

export const metadata: Metadata = {
  title: "Din Sabic — Software Developer in St. Gallen",
  description: "Explore Din Sabic’s work, engineering projects and personal archive. Based in St. Gallen, Switzerland.",
  icons: {
    icon: [
      {
        url: "/img/favicon_dark.svg",
        type: "image/svg+xml",
      },
      {
        url: "/img/favicon_dark.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        url: "/img/favicon_light.svg",
        media: "(prefers-color-scheme: dark)",
        type: "image/svg+xml",
      },
      {
        url: "/img/favicon_light.png",
        media: "(prefers-color-scheme: dark)",
        sizes: "512x512",
        type: "image/png",
      },
    ],
    shortcut: "/img/favicon_dark.png",
    apple: "/img/favicon_dark.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
