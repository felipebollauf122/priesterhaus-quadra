import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Botanical } from "@/components/Botanical";

/**
 * Inner-page header: optional back arrow + engraved display title + support
 * line, matching the "Escolha a data / Escolha o horário" screens.
 */
export function SignHeader({
  titulo,
  subtitulo,
  voltarHref,
  decorativo,
}: {
  titulo: string;
  subtitulo?: string;
  voltarHref?: string;
  decorativo?: boolean;
}) {
  return (
    <header className="relative px-4 pt-6 pb-5">
      {decorativo && <Botanical />}
      {voltarHref && (
        <Link
          href={voltarHref}
          aria-label="Voltar"
          className="relative mb-4 -ml-1.5 grid h-9 w-9 place-items-center text-amber-light transition active:scale-90 active:opacity-70"
        >
          <ArrowLeft size={23} aria-hidden />
        </Link>
      )}
      <h1 className="font-display relative text-[1.75rem] leading-[1.08] text-cream">
        {titulo}
      </h1>
      {subtitulo && <p className="relative mt-2.5 text-[0.82rem] leading-relaxed text-cream/85">{subtitulo}</p>}
    </header>
  );
}
