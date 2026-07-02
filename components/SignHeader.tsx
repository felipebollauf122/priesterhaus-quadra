import { OktoberfestBanner } from "@/components/OktoberfestBanner";

export function SignHeader({ subtitulo = "Reserva de Quadra" }: { subtitulo?: string }) {
  return (
    <header className="relative px-4 pt-5 pb-4 text-center">
      {/* Edison string-lights */}
      <div aria-hidden className="edison mb-4">
        {Array.from({ length: 9 }).map((_, i) => (
          <i key={i} />
        ))}
      </div>

      {/* Metal illuminated wordmark */}
      <h1 className="font-display metal-sign text-5xl sm:text-6xl leading-none">
        PRIESTERHAUS
      </h1>
      <p className="mt-1 text-[0.7rem] uppercase tracking-[0.4em] text-amber">
        {subtitulo}
      </p>

      {/* Oktoberfest decorative strip (steins, pretzel, hops) */}
      <OktoberfestBanner />
    </header>
  );
}
