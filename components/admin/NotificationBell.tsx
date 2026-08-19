"use client";
import { useEffect, useRef, useState } from "react";
import { Bell, Ban, CalendarCheck, TriangleAlert, X } from "lucide-react";
import { useAdminAuth } from "@/lib/admin-context";
import { pushSuportado, inscreverPush } from "@/lib/push-client";

type Notificacao = {
  id: string;
  tipo: "nova_venda" | "reserva_cancelada" | "pix_expirado";
  titulo: string;
  mensagem: string;
  lida: boolean;
  criada_em: string;
};

const ICONE: Record<Notificacao["tipo"], typeof Bell> = {
  nova_venda: CalendarCheck,
  reserva_cancelada: Ban,
  pix_expirado: TriangleAlert,
};

function tempoRelativo(iso: string): string {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "agora";
  if (min < 60) return `${min}min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

export function NotificationBell() {
  const { chamar } = useAdminAuth();
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<Notificacao[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [pushAtivo, setPushAtivo] = useState<null | boolean>(null);
  const ref = useRef<HTMLDivElement>(null);

  async function carregar() {
    const r = await chamar("notificacoes-listar");
    setItens(r?.notificacoes ?? []);
    setNaoLidas(r?.naoLidas ?? 0);
  }

  useEffect(() => {
    carregar();
    const t = setInterval(carregar, 30_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!pushSuportado()) { setPushAtivo(false); return; }
    navigator.serviceWorker.getRegistration().then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription();
      setPushAtivo(!!sub);
    });
  }, []);

  useEffect(() => {
    function fora(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

  async function marcarTodasLidas() {
    setNaoLidas(0);
    setItens((atual) => atual.map((n) => ({ ...n, lida: true })));
    await chamar("notificacoes-marcar-lida", { todas: true });
  }

  async function ativarPush() {
    const resultado = await inscreverPush((body) => chamar("push-subscribe", body));
    setPushAtivo(resultado === "ativado");
  }

  return (
    <div ref={ref} className="fixed right-4 top-4 z-50 md:right-6 md:top-6">
      <button
        onClick={() => setAberto((v) => !v)}
        aria-label="Notificações"
        className="card-tap relative grid h-11 w-11 place-items-center rounded-full border border-amber/25 bg-madeira text-amber-light shadow-lg"
      >
        <Bell size={19} aria-hidden />
        {naoLidas > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-croceta px-1 text-[0.65rem] font-bold text-white nums">
            {naoLidas > 9 ? "9+" : naoLidas}
          </span>
        )}
      </button>

      {aberto && (
        <div className="pop-in card absolute right-0 mt-2 max-h-[70vh] w-[min(88vw,360px)] overflow-y-auto p-0">
          <div className="sticky top-0 flex items-center justify-between border-b border-madeira-3 bg-madeira px-4 py-3">
            <p className="font-display text-sm tracking-wide text-cream">Notificações</p>
            <div className="flex items-center gap-3">
              {naoLidas > 0 && (
                <button onClick={marcarTodasLidas} className="text-xs text-amber-light underline-offset-2 hover:underline">
                  Marcar lidas
                </button>
              )}
              <button onClick={() => setAberto(false)} aria-label="Fechar" className="text-cream-dim">
                <X size={16} aria-hidden />
              </button>
            </div>
          </div>

          {pushAtivo === false && (
            <div className="border-b border-madeira-3 p-3">
              <button
                onClick={ativarPush}
                className="btn-outline w-full rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider"
              >
                Ativar alerta no navegador
              </button>
            </div>
          )}

          {itens.length === 0 ? (
            <p className="p-6 text-center text-sm text-cream-dim">Nenhuma notificação ainda.</p>
          ) : (
            <ul className="divide-y divide-madeira-3/60">
              {itens.map((n) => {
                const Icone = ICONE[n.tipo] ?? Bell;
                return (
                  <li key={n.id} className={`flex gap-3 px-4 py-3 ${n.lida ? "" : "bg-amber/5"}`}>
                    <Icone size={16} className="mt-0.5 shrink-0 text-amber" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-cream">{n.titulo}</p>
                      <p className="mt-0.5 text-xs leading-snug text-cream-dim">{n.mensagem}</p>
                      <p className="mt-1 text-[0.65rem] text-cream-dim/70">{tempoRelativo(n.criada_em)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
