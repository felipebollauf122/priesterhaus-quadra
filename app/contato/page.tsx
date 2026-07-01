import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";
import { MessageCircle, MapPin } from "lucide-react";

const WHATS = process.env.NEXT_PUBLIC_WHATSAPP ?? "5547884453086";

export default function Contato() {
  return (
    <main className="mx-auto max-w-md px-4 pb-28 text-center">
      <SignHeader subtitulo="Contato" />

      <div className="enamel--free bolt relative rounded-xl p-6 pt-7">
        <span className="b3" aria-hidden />
        <span className="b4" aria-hidden />
        <p className="font-display text-3xl tracking-wide text-cream">Priester House</p>
        <p className="mt-1 text-croceta font-semibold uppercase tracking-widest text-xs">
          Casa do Padre · Chopp Croceta
        </p>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-cream-dim">
          <MapPin size={15} aria-hidden /> Jaraguá do Sul · SC
        </p>

        <a
          href={`https://wa.me/${WHATS}`}
          className="brass mt-6 flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-xl tracking-wide"
        >
          <MessageCircle size={20} aria-hidden /> Falar no WhatsApp
        </a>
      </div>

      <p className="mt-4 text-[0.7rem] text-cream-dim">
        Reservas de quadra e espaço · pague por Pix
      </p>

      <BottomNav />
    </main>
  );
}
