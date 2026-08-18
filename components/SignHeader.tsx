import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Inner-page header: optional back arrow + engraved display title + support
 * line, matching the "Escolha a data / Escolha o horário" screens.
 */
export function SignHeader({
  titulo,
  subtitulo,
  voltarHref,
}: {
  titulo: string;
  subtitulo?: string;
  voltarHref?: string;
}) {
  return (
    <header className="px-4 pt-6 pb-5">
      {voltarHref && (
        <Link
          href={voltarHref}
          aria-label="Voltar"
          className="mb-4 grid h-10 w-10 place-items-center rounded-lg border border-madeira-3 text-cream"
        >
          <ArrowLeft size={20} aria-hidden />
        </Link>
      )}
      <h1 className="font-display text-[1.7rem] font-bold uppercase leading-tight tracking-wide text-cream">
        {titulo}
      </h1>
      {subtitulo && <p className="mt-1.5 text-sm text-cream-dim">{subtitulo}</p>}
    </header>
  );
}
