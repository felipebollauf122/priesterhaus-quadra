import type { Metadata } from "next";
import { Cinzel, Familjen_Grotesk } from "next/font/google";
import "./globals.css";

// Display: Cinzel — classic engraved roman capitals, matches the tavern-badge
// look of the brand. Body: Familjen Grotesk — warm grotesque, high legibility
// on mobile. Real numbers always use tabular-nums (.nums).
const cinzel = Cinzel({ subsets: ["latin", "latin-ext"], variable: "--font-display", weight: ["400", "600", "700"] });
const familjen = Familjen_Grotesk({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Quadra Priesterhaus — Reserva de Quadra",
  description: "Reserve a quadra da Priesterhaus e viva o jogo. Pague por Pix.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Quadra Priesterhaus" },
};

export const viewport = { themeColor: "#17100A" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${cinzel.variable} ${familjen.variable}`}>
      <body>{children}</body>
    </html>
  );
}
