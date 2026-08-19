import type { Metadata, Viewport } from "next";
import { Rye, Inter } from "next/font/google";
import { PushPrompt } from "@/components/PushPrompt";
import "./globals.css";

// Display: Rye — hand-cut western woodblock capitals, the saloon-sign look
// of the brand. Body: Inter — clean, high legibility on mobile. Real numbers
// always use tabular-nums (.nums).
const rye = Rye({ subsets: ["latin"], variable: "--font-display", weight: "400" });
const inter = Inter({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Quadra Priesterhaus — Reserva de Quadra",
  description: "Reserve a quadra da Priesterhaus e viva o jogo. Pague por Pix.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Quadra Priesterhaus" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
};

// viewportFit: "cover" lets the page draw under the iOS home-indicator area —
// without it env(safe-area-inset-bottom) is always 0 and the standalone PWA
// leaves a blank OS-painted strip below the fixed bottom nav.
export const viewport: Viewport = { themeColor: "#0A0907", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${rye.variable} ${inter.variable}`}>
      <body>
        {children}
        <PushPrompt />
      </body>
    </html>
  );
}
