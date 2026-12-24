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
} from "next/font/google";
import { Header } from "@/components/header";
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
const fonts = [devanagari, bangla, tamil, telugu, kannada, malayalam, gujarati, gurmukhi, odia];

export const metadata: Metadata = {
  title: { default: "Kitaab FM", template: "%s | Kitaab FM" },
  description: "Upload a chapter. Two hosts talk it through in your language. Tomorrow, a 2-minute voice quiz makes sure it stuck.",
};
export const viewport: Viewport = { themeColor: "#cfe5d6", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fonts.map((f) => f.variable).join(" ")} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <Header />
        <main className="flex-1 pb-16">{children}</main>
      </body>
    </html>
  );
}
