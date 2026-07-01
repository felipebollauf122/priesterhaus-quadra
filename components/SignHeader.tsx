export function SignHeader() {
  return (
    <header className="relative overflow-hidden pt-6 pb-8 text-center">
      <div aria-hidden className="string-lights" />
      <h1
        className="font-display text-4xl sm:text-5xl tracking-wide"
        style={{
          color: "var(--cream)",
          textShadow: "0 0 8px rgba(232,165,75,.55), 0 0 22px rgba(232,165,75,.30)",
        }}
      >
        PRIESTERHAUS
      </h1>
      <p className="mt-1 text-sm uppercase tracking-[.25em] text-[var(--amber)]">
        Reserva de Quadra
      </p>
    </header>
  );
}
