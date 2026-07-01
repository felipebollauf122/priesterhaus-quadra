import type { Metadata } from "next";
import { Bebas_Neue, Familjen_Grotesk, Doto } from "next/font/google";
import "./globals.css";

// Display: Bebas Neue — condensed oktoberfest placard type, used only for big
// headings and hours. Body: Familjen Grotesk — warm German grotesque, high
// legibility on mobile. Data: Doto — dot-matrix, used ONLY for the decorative
// red-LED readout (real numbers use Familjen Grotesk + tabular-nums).
const bebas = Bebas_Neue({ subsets: ["latin"], variable: "--font-display", weight: "400" });
const familjen = Familjen_Grotesk({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700"] });
const doto = Doto({ subsets: ["latin"], variable: "--font-led", weight: ["500", "700", "900"] });

export const metadata: Metadata = {
  title: "Priester House — Reserva de Quadra",
  description: "Reserve a quadra coberta da Priester House. Pague por Pix.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Priester House" },
};

export const viewport = { themeColor: "#150E09" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${bebas.variable} ${familjen.variable} ${doto.variable}`}>
      <body>{children}</body>
    </html>
  );
}
