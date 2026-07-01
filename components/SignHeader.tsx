"use client";
import { useEffect, useState } from "react";

/** Live São Paulo clock for the LED strip. */
function useRelogioSP() {
  const [txt, setTxt] = useState("--:--");
  useEffect(() => {
    const fmt = () =>
      new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date());
    setTxt(fmt());
    const t = setInterval(() => setTxt(fmt()), 1000);
    return () => clearInterval(t);
  }, []);
  return txt;
}

export function SignHeader({ subtitulo = "Reserva de Quadra" }: { subtitulo?: string }) {
  const hora = useRelogioSP();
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

      {/* Red LED status strip — decorative readout beside a legible label */}
      <div className="led-panel mx-auto mt-4 flex max-w-[16rem] items-center justify-between px-3 py-1.5">
        <span className="text-[0.6rem] uppercase tracking-widest text-cream-dim">
          Casa do Padre
        </span>
        <span className="led text-lg" aria-label={`Horário atual ${hora}`}>
          {hora}
        </span>
      </div>
    </header>
  );
}
