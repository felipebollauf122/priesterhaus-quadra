import Image from "next/image";
import { MessageCircle, MapPin } from "lucide-react";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

const WHATS = process.env.NEXT_PUBLIC_WHATSAPP ?? "5547884453086";

export default function Contato() {
  return (
    <main className="mx-auto max-w-md px-4 pb-28">
      <SignHeader titulo="Contato" voltarHref="/" />

      <div className="card p-6 text-center">
        <Image
          src="/priesterhaus-logo.png"
          alt=""
          width={96}
          height={89}
          priority
          className="mx-auto h-auto"
        />
        <p className="font-display mt-3 text-2xl font-bold uppercase tracking-wide text-cream">
          Quadra Priesterhaus
        </p>
        <p className="mt-1 text-[0.68rem] font-semibold uppercase tracking-[0.25em] text-amber">
          Casa do Padre · Chopp Croceta
        </p>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-cream-dim">
          <MapPin size={15} aria-hidden /> Jaraguá do Sul · SC
        </p>

        <a
          href={`https://wa.me/${WHATS}`}
          className="btn-whatsapp mt-6 flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-display text-base font-bold uppercase tracking-widest"
        >
          <MessageCircle size={19} aria-hidden /> Falar no WhatsApp
        </a>
      </div>

      <p className="mt-4 text-center text-[0.7rem] text-cream-dim">
        Reservas de quadra e espaço · pague por Pix
      </p>

      <BottomNav />
    </main>
  );
}
