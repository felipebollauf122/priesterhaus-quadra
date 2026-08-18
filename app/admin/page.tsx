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

function Stat({ rotulo, valor, sub, d }: { rotulo: string; valor: string; sub?: string; d?: number }) {
  return (
    <div className="card card-tap reveal p-4" style={{ ["--d" as string]: `${d ?? 0}s` }}>
      <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-cream-dim">{rotulo}</p>
      <p className="font-display mt-1 text-2xl font-bold text-amber nums">{valor}</p>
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
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold uppercase tracking-[0.12em] text-cream">
          Dashboard
        </h1>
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
              d={0}
            />
            <Stat
              rotulo="Reservas hoje"
              valor={String(dash.reservasHoje)}
              sub={
                dash.proximaReserva
                  ? `Próxima: ${String(dash.proximaReserva.horas[0]).padStart(2, "0")}:00`
                  : "Sem próxima reserva"
              }
              d={0.08}
            />
            <Stat
              rotulo="Horas alugadas"
              valor={`${dash.horasAlugadasHoje}h`}
              sub={`de ${dash.horasDisponiveisHoje}h disponíveis`}
              d={0.16}
            />
            <Stat
              rotulo="Taxa de ocupação"
              valor={`${Math.round(dash.taxaOcupacaoHoje * 100)}%`}
              sub="Hoje"
              d={0.24}
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {/* Upcoming reservations */}
            <div className="card reveal p-5" style={{ ["--d" as string]: ".3s" }}>
              <h2 className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-cream-dim">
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
            <div className="card reveal p-5" style={{ ["--d" as string]: ".38s" }}>
              <h2 className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-cream-dim">
                Faturamento (mês)
              </h2>
              <p className="font-display mt-1 text-3xl font-bold text-amber nums">
                {formatBRL(dash.faturamentoMesCentavos)}
              </p>
              <div className="mt-4 flex h-28 items-end gap-[2px]" aria-hidden>
                {dash.serieMes.map((d, i) => (
                  <span
                    key={d.dia}
                    title={`Dia ${d.dia}: ${formatBRL(d.centavos)}`}
                    className="bar-grow flex-1 rounded-t-sm bg-amber/85 transition-colors hover:bg-amber"
                    style={{
                      height: d.centavos > 0 ? `${Math.max((d.centavos / maxDia) * 100, 4)}%` : "2px",
                      opacity: d.centavos > 0 ? 1 : 0.25,
                      ["--d" as string]: `${i * 0.02}s`,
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
