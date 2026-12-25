import type { Metadata, Viewport } from "next";
import {
  Anek_Bangla,
  Anek_Devanagari,
  Anek_Gujarati,
  Anek_Gurmukhi,
  Anek_Kannada,
  Anek_Malayalam,
  Anek_Odia,
  Anek_Tamil,
  Anek_Telugu,
  Kalam,
} from "next/font/google";
import { cookies } from "next/headers";
import { Header } from "@/components/header";
import { SmoothScroll } from "@/components/smooth-scroll";
import { DAYS_COOKIE, MAX_TRAVEL_DAYS } from "@/lib/session";
import "lenis/dist/lenis.css";
import "./globals.css";

const devanagari = Anek_Devanagari({ subsets: ["latin", "devanagari"], axes: ["wdth"], variable: "--anek-devanagari" });
// The rest download only when a page shows their script.
const bangla = Anek_Bangla({ subsets: ["bengali"], preload: false, variable: "--anek-bangla" });
const tamil = Anek_Tamil({ subsets: ["tamil"], preload: false, variable: "--anek-tamil" });
const telugu = Anek_Telugu({ subsets: ["telugu"], preload: false, variable: "--anek-telugu" });
const kannada = Anek_Kannada({ subsets: ["kannada"], preload: false, variable: "--anek-kannada" });
const malayalam = Anek_Malayalam({ subsets: ["malayalam"], preload: false, variable: "--anek-malayalam" });
const gujarati = Anek_Gujarati({ subsets: ["gujarati"], preload: false, variable: "--anek-gujarati" });
const gurmukhi = Anek_Gurmukhi({ subsets: ["gurmukhi"], preload: false, variable: "--anek-gurmukhi" });
const odia = Anek_Odia({ subsets: ["oriya"], preload: false, variable: "--anek-odia" });
const kalam = Kalam({ subsets: ["latin", "devanagari"], weight: "700", variable: "--kalam" });
const fonts = [kalam, devanagari, bangla, tamil, telugu, kannada, malayalam, gujarati, gurmukhi, odia];

export const metadata: Metadata = {
  title: { default: "Kitaab FM", template: "%s | Kitaab FM" },
  description: "Upload a chapter. Two hosts talk it through in your language. Tomorrow, a 2-minute voice quiz makes sure it stuck.",
};
export const viewport: Viewport = { themeColor: "#ffc21a", viewportFit: "cover" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Read here so the demo banner is in the first paint and never pushes the page down.
  const days = Math.min(Number((await cookies()).get(DAYS_COOKIE)?.value) || 0, MAX_TRAVEL_DAYS);
  return (
    <html lang="en" className={`${fonts.map((f) => f.variable).join(" ")} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <a href="#main" className="btn btn-main sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:px-5 focus:pt-2.5 focus:pb-1.5">
          Skip to content
        </a>
        <SmoothScroll />
        <Header daysAhead={days} />
        <main id="main" tabIndex={-1} className="flex flex-1 flex-col overflow-x-clip outline-none">{children}</main>
      </body>
    </html>
  );
}
