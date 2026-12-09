import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { LiveRegion } from "@/components/site/live-region";
import { SkipLink } from "@/components/site/skip-link";
import "./globals.css";

const fraunces = localFont({
  variable: "--font-fraunces",
  display: "swap",
  src: [
    { path: "./fonts/fraunces-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/fraunces-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/fraunces-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});

const inter = localFont({
  variable: "--font-inter",
  display: "swap",
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "BienDecider · De votre idée à un projet clair",
  description:
    "BienDecider aide les entrepreneurs à transformer une idée ou un problème en projet clair, à partager s’ils le souhaitent avec un développeur.",
};

export const viewport: Viewport = { themeColor: "#F6F4EE" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${fraunces.variable} ${inter.variable}`}>
      <body>
        <SkipLink />
        <LiveRegion>{children}</LiveRegion>
      </body>
    </html>
  );
}
