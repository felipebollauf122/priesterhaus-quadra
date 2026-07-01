import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

const WHATS = process.env.NEXT_PUBLIC_WHATSAPP ?? "5547884453086";

export default function Contato() {
  return (
    <main className="mx-auto max-w-md px-4 pb-24 text-center">
      <SignHeader />
      <div className="rounded-xl border border-[var(--surface-2)] bg-[var(--surface)] p-6">
        <p className="font-display text-2xl text-[var(--cream)]">Priester House</p>
        <p className="mt-2 text-[var(--cream)]/80">Casa do Padre · Chopp artesanal Croceta</p>
        <a href={`https://wa.me/${WHATS}`}
          className="mt-5 block rounded-lg bg-[var(--amber)] px-4 py-3 font-semibold text-[var(--bg)]">
          Falar no WhatsApp
        </a>
      </div>
      <BottomNav />
    </main>
  );
}
