"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { useAdminAuth } from "@/lib/admin-context";
import { formatBRL } from "@/lib/money";
import { formatFaixaHoras } from "@/lib/horas";

type GrupoResumo = {
  data: string; horas: number[]; nome: string; telefone: string; totalCentavos: number;
};

type Dashboard = {
  faturadoHojeCentavos: number;
  reservasHoje: number;
  horasAlugadasHoje: number;
  horasDisponiveisHoje: number;
  taxaOcupacaoHoje: number;
  proximaReserva: GrupoResumo | null;
  proximasReservas: GrupoResumo[];
  faturamentoMesCentavos: number;
  serieMes: { dia: number; centavos: number }[];
};

function Stat({ rotulo, valor, sub }: { rotulo: string; valor: string; sub?: string }) {
  return (
    <div className="card card-tap p-4">
      <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-amber/80">{rotulo}</p>
      <p className="nums mt-1.5 text-2xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
        {valor}
      </p>
      {sub && <p className="mt-0.5 text-xs text-cream-dim">{sub}</p>}
    </div>
  );
}

export default function AdminDashboard() {
  const { nome, chamar, sair } = useAdminAuth();
  const [dash, setDash] = useState<Dashboard | null>(null);

  useEffect(() => {
    chamar("dashboard").then(setDash);
  }, []);

  const maxDia = dash ? Math.max(...dash.serieMes.map((d) => d.centavos), 1) : 1;

  return (
    <main className="page-enter mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl text-cream">Dashboard</h1>
        <div className="flex items-center gap-4">
          {nome && <p className="text-sm text-cream-dim">Olá, {nome}</p>}
          <button
            onClick={sair}
            className="flex items-center gap-1.5 text-xs font-semibold text-croceta"
          >
            <LogOut size={14} aria-hidden /> Sair
          </button>
        </div>
      </div>

      {!dash ? (
        <p className="mt-10 text-center text-cream-dim">Carregando…</p>
      ) : (
        <>
          {/* Stat cards */}
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              rotulo="Faturamento hoje"
              valor={formatBRL(dash.faturadoHojeCentavos)}
              sub={`${dash.reservasHoje} ${dash.reservasHoje === 1 ? "reserva" : "reservas"}`}
            />
            <Stat
              rotulo="Reservas hoje"
              valor={String(dash.reservasHoje)}
              sub={
                dash.proximaReserva
                  ? `Próxima: ${String(dash.proximaReserva.horas[0]).padStart(2, "0")}:00`
                  : "Sem próxima reserva"
              }
            />
            <Stat
              rotulo="Horas alugadas"
              valor={`${dash.horasAlugadasHoje}h`}
              sub={`de ${dash.horasDisponiveisHoje}h disponíveis`}
            />
            <Stat
              rotulo="Taxa de ocupação"
              valor={`${Math.round(dash.taxaOcupacaoHoje * 100)}%`}
              sub="Hoje"
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {/* Upcoming reservations */}
            <div className="card p-5">
              <h2 className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-amber/85">
                Próximas reservas
              </h2>
              {dash.proximasReservas.length === 0 ? (
                <p className="mt-4 text-sm text-cream-dim">
                  Tudo tranquilo por aqui. Nenhuma reserva agendada.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-madeira-3/60">
                  {dash.proximasReservas.map((g, i) => (
                    <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                      <span>
                        <span className="font-semibold text-cream nums">
                          {formatFaixaHoras(g.horas)}
                        </span>
                        <span className="ml-2 text-cream-dim">{g.nome}</span>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="text-xs text-cream-dim nums">{g.horas.length}h</span>
                        <span className="text-amber nums">{formatBRL(g.totalCentavos)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href="/admin/agenda"
                className="divider-gold mt-3 block pt-3 text-center text-xs font-bold uppercase tracking-[0.18em] text-amber"
              >
                Ver agenda completa
              </Link>
            </div>

            {/* Monthly revenue chart */}
            <div className="card p-5">
              <h2 className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-amber/85">
                Faturamento (mês)
              </h2>
              <p className="nums mt-1 text-3xl text-amber-light" style={{ fontFamily: "Georgia, serif" }}>
                {formatBRL(dash.faturamentoMesCentavos)}
              </p>
              <div className="mt-4 flex h-28 items-end gap-0.5" aria-hidden>
                {dash.serieMes.map((d, i) => (
                  <span
                    key={d.dia}
                    title={`Dia ${d.dia}: ${formatBRL(d.centavos)}`}
                    className="bar-grow flex-1 rounded-t-sm bg-linear-to-b from-amber-light to-amber-deep shadow-[inset_0_1px_0_rgba(255,255,255,.16)]"
                    style={{
                      height: d.centavos > 0 ? `${Math.max((d.centavos / maxDia) * 100, 4)}%` : "2px",
                      opacity: d.centavos > 0 ? 1 : 0.25,
                      animationDelay: `${i * 18}ms`,
                    }}
                  />
                ))}
              </div>
              <div className="mt-1.5 flex justify-between text-[0.6rem] text-cream-dim nums" aria-hidden>
                {[1, 5, 10, 15, 20, 25, dash.serieMes.length].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
