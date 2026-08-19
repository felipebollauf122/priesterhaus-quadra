"use client";
import { useEffect, useState } from "react";
import { useAdminAuth } from "@/lib/admin-context";
import { formatBRL } from "@/lib/money";
import { todayInSP } from "@/lib/datetime";

type Relatorio = {
  faturamentoCentavos: number;
  numeroReservas: number;
  horasAlugadas: number;
  ticketMedioCentavos: number;
  taxaOcupacao: number;
};

type Filtro = "hoje" | "semana" | "mes" | "custom";

const campoCls =
  "mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream focus:border-amber";

function addDaysUTC(data: string, dias: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "UTC" }).format(d);
}

export default function AdminRelatorios() {
  const { chamar } = useAdminAuth();

  const [inicio, setInicio] = useState(() => {
    const hoje = todayInSP(new Date());
    return `${hoje.slice(0, 7)}-01`;
  });
  const [fim, setFim] = useState(() => todayInSP(new Date()));
  const [filtroAtivo, setFiltroAtivo] = useState<Filtro>("mes");

  const [relatorio, setRelatorio] = useState<Relatorio | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  async function buscar(i: string, f: string) {
    if (!i || !f) {
      setErro("Selecione as duas datas do período.");
      return;
    }
    setCarregando(true);
    setErro("");
    setRelatorio(null);
    try {
      const resp = await chamar("relatorio", { inicio: i, fim: f });
      if (resp && typeof resp.faturamentoCentavos === "number") {
        setRelatorio(resp);
      } else {
        setErro("Não foi possível carregar o relatório agora. Tente novamente.");
      }
    } catch {
      setErro("Erro de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  function aplicarRapido(filtro: Filtro) {
    const hoje = todayInSP(new Date());
    let i = hoje;
    let f = hoje;
    if (filtro === "semana") {
      i = addDaysUTC(hoje, -6);
      f = hoje;
    } else if (filtro === "mes") {
      i = `${hoje.slice(0, 7)}-01`;
      f = hoje;
    }
    setInicio(i);
    setFim(f);
    setFiltroAtivo(filtro);
    buscar(i, f);
  }

  function aplicarPersonalizado() {
    setFiltroAtivo("custom");
    buscar(inicio, fim);
  }

  useEffect(() => {
    buscar(inicio, fim);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const botaoFiltroCls = (ativo: boolean) =>
    ativo
      ? "btn-gold rounded-lg px-3 py-2 text-center text-sm font-display tracking-wide"
      : "btn-outline rounded-lg px-3 py-2 text-center text-sm font-display tracking-wide";

  const semDados =
    !carregando && !erro && relatorio !== null && relatorio.numeroReservas === 0;

  return (
    <main className="page-enter mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-3xl tracking-wide text-cream">Relatórios</h1>

      <div className="mt-6 grid grid-cols-3 gap-2">
        <button onClick={() => aplicarRapido("hoje")} className={botaoFiltroCls(filtroAtivo === "hoje")}>
          Hoje
        </button>
        <button onClick={() => aplicarRapido("semana")} className={botaoFiltroCls(filtroAtivo === "semana")}>
          Esta semana
        </button>
        <button onClick={() => aplicarRapido("mes")} className={botaoFiltroCls(filtroAtivo === "mes")}>
          Este mês
        </button>
      </div>

      <div className="mt-4 enamel--free rounded-xl p-4">
        <p className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-amber/85">Período personalizado</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <label className="block text-sm text-cream-dim">
            Início
            <input
              type="date"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              className={campoCls}
            />
          </label>
          <label className="block text-sm text-cream-dim">
            Fim
            <input
              type="date"
              value={fim}
              onChange={(e) => setFim(e.target.value)}
              className={campoCls}
            />
          </label>
        </div>
        <button
          onClick={aplicarPersonalizado}
          className="btn-gold mt-3 w-full rounded-lg px-4 py-2 text-center font-display text-base tracking-wide"
        >
          Aplicar
        </button>
      </div>

      {carregando ? (
        <p className="mt-8 text-center text-cream-dim">Carregando…</p>
      ) : erro ? (
        <p className="mt-8 text-center text-croceta">{erro}</p>
      ) : semDados ? (
        <p className="mt-8 text-center text-cream-dim">
          Nenhuma reserva confirmada nesse período.
        </p>
      ) : relatorio ? (
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="enamel--free card-tap rounded-xl p-4">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-amber/80">Faturamento</p>
            <p className="nums mt-1.5 text-2xl text-amber-light" style={{ fontFamily: "Georgia, serif" }}>
              {formatBRL(relatorio.faturamentoCentavos)}
            </p>
          </div>
          <div className="enamel--free card-tap rounded-xl p-4">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-amber/80">Reservas</p>
            <p className="nums mt-1.5 text-2xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
              {relatorio.numeroReservas}
            </p>
          </div>
          <div className="enamel--free card-tap rounded-xl p-4">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-amber/80">Horas alugadas</p>
            <p className="nums mt-1.5 text-2xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
              {relatorio.horasAlugadas}
            </p>
          </div>
          <div className="enamel--free card-tap rounded-xl p-4">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-amber/80">Ticket médio</p>
            <p className="nums mt-1.5 text-2xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
              {formatBRL(relatorio.ticketMedioCentavos)}
            </p>
          </div>
          <div className="enamel--free card-tap rounded-xl p-4 col-span-2">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-amber/80">Taxa de ocupação</p>
            <p className="nums mt-1.5 text-2xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
              {Math.round(relatorio.taxaOcupacao * 100)}%
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
