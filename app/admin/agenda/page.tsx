"use client";
import { useEffect, useMemo, useState } from "react";
import { useAdminAuth } from "@/lib/admin-context";
import { formatBRL } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { todayInSP, weekdayOf } from "@/lib/datetime";
import { Repeat } from "lucide-react";

type StatusReserva = "pendente" | "confirmada" | "cancelada" | "expirada";

type Reserva = {
  id: string;
  grupo_id: string;
  codigo: string;
  data: string;
  hora_inicio: number;
  nome: string;
  telefone: string;
  tipo_jogo: string | null;
  observacao: string | null;
  status: StatusReserva;
  valor_centavos: number;
  pagamento_id: string | null;
  expira_em: string | null;
  criada_em: string | null;
  cancelada_em: string | null;
  cancelada_por: string | null;
  quadra_id: string | null;
  horario_fixo_id: string | null;
};

type Bloqueio = {
  id: string;
  data: string;
  hora_inicio: number | null;
  hora_fim: number | null;
  motivo: string | null;
};

type Slot = {
  hora: number;
  livre: boolean;
  motivo?: "reservado" | "bloqueado";
};

type Linha =
  | { hora: number; estado: "livre" }
  | { hora: number; estado: "reservado"; reserva: Reserva | null }
  | { hora: number; estado: "bloqueado"; bloqueio: Bloqueio | null };

type ResumoDia = { total: number; temFixo: boolean; bloqueadoDiaInteiro: boolean };

function formatHora(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}

function mesDeData(data: string): string {
  return data.slice(0, 7);
}

function primeiroDiaMes(mes: string): string {
  return `${mes}-01`;
}

function ultimoDiaMes(mes: string): string {
  const [ano, m] = mes.split("-").map(Number);
  const dias = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return `${mes}-${String(dias).padStart(2, "0")}`;
}

function addMeses(mes: string, delta: number): string {
  const [ano, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(ano, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function rotuloMes(mes: string): string {
  const dt = new Date(`${primeiroDiaMes(mes)}T12:00:00Z`);
  const texto = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(dt);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function statusInfo(status: StatusReserva): { label: string; pillClass: string } {
  switch (status) {
    case "confirmada":
      return { label: "Confirmada", pillClass: "pill--ok" };
    case "pendente":
      return { label: "Pendente", pillClass: "pill--gold" };
    case "cancelada":
      return { label: "Cancelada", pillClass: "pill--no" };
    case "expirada":
      return { label: "Expirada", pillClass: "pill--dim" };
    default:
      return { label: status, pillClass: "pill--dim" };
  }
}

function montarLinhas(slots: Slot[], reservas: Reserva[], bloqueios: Bloqueio[]): Linha[] {
  return slots.map((s) => {
    if (s.livre) return { hora: s.hora, estado: "livre" as const };

    if (s.motivo === "reservado") {
      const reserva =
        reservas.find(
          (r) => r.hora_inicio === s.hora && (r.status === "pendente" || r.status === "confirmada")
        ) ?? null;
      return { hora: s.hora, estado: "reservado" as const, reserva };
    }

    const bloqueio =
      bloqueios.find((b) => {
        if (b.hora_inicio === null) return true; // bloqueio de dia inteiro cobre qualquer hora
        const fim = b.hora_fim ?? b.hora_inicio;
        return s.hora >= b.hora_inicio && s.hora <= fim;
      }) ?? null;
    return { hora: s.hora, estado: "bloqueado" as const, bloqueio };
  });
}

function montarResumoMes(reservas: Reserva[], bloqueios: Bloqueio[]): Map<string, ResumoDia> {
  const mapa = new Map<string, ResumoDia>();
  function linha(data: string): ResumoDia {
    let r = mapa.get(data);
    if (!r) {
      r = { total: 0, temFixo: false, bloqueadoDiaInteiro: false };
      mapa.set(data, r);
    }
    return r;
  }
  for (const r of reservas) {
    if (r.status !== "pendente" && r.status !== "confirmada") continue;
    const resumo = linha(r.data);
    resumo.total++;
    if (r.horario_fixo_id) resumo.temFixo = true;
  }
  for (const b of bloqueios) {
    if (b.hora_inicio === null) linha(b.data).bloqueadoDiaInteiro = true;
  }
  return mapa;
}

export default function AdminAgenda() {
  const { chamar } = useAdminAuth();
  const hoje = todayInSP(new Date());
  const [mesAtual, setMesAtual] = useState(() => mesDeData(hoje));
  const [data, setData] = useState(hoje);

  const [reservasMes, setReservasMes] = useState<Reserva[]>([]);
  const [bloqueiosMes, setBloqueiosMes] = useState<Bloqueio[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [carregandoMes, setCarregandoMes] = useState(true);
  const [carregandoDia, setCarregandoDia] = useState(true);
  const [erro, setErro] = useState("");
  const [processando, setProcessando] = useState<string | null>(null);

  async function carregarMes(mes: string) {
    setCarregandoMes(true);
    setErro("");
    try {
      const inicio = primeiroDiaMes(mes);
      const fim = ultimoDiaMes(mes);
      const [listarResp, bloqueiosResp] = await Promise.all([
        chamar("listar", { data: inicio, ate: fim }),
        chamar("listar-bloqueios", { data: inicio, ate: fim }),
      ]);
      setReservasMes((listarResp?.reservas ?? []) as Reserva[]);
      setBloqueiosMes((bloqueiosResp?.bloqueios ?? []) as Bloqueio[]);
    } catch {
      setErro("Falha de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setCarregandoMes(false);
    }
  }

  async function carregarDia(d: string) {
    setCarregandoDia(true);
    try {
      const dispJson = await fetch(`/api/disponibilidade?data=${d}`).then((r) => r.json());
      if (!dispJson || dispJson.error) {
        setErro("Não foi possível carregar a agenda deste dia.");
        setSlots([]);
        return;
      }
      setSlots(dispJson.slots ?? []);
    } catch {
      setErro("Falha de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setCarregandoDia(false);
    }
  }

  useEffect(() => {
    carregarMes(mesAtual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mesAtual]);

  useEffect(() => {
    carregarDia(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  function selecionarMes(mes: string) {
    setMesAtual(mes);
    const inicio = primeiroDiaMes(mes);
    const fim = ultimoDiaMes(mes);
    setData((d) => (d >= inicio && d <= fim ? d : inicio));
  }

  function irParaHoje() {
    setMesAtual(mesDeData(hoje));
    setData(hoje);
  }

  const resumoMes = useMemo(() => montarResumoMes(reservasMes, bloqueiosMes), [reservasMes, bloqueiosMes]);
  const reservasDia = useMemo(() => reservasMes.filter((r) => r.data === data), [reservasMes, data]);
  const bloqueiosDia = useMemo(() => bloqueiosMes.filter((b) => b.data === data), [bloqueiosMes, data]);
  const linhas = useMemo(() => montarLinhas(slots, reservasDia, bloqueiosDia), [slots, reservasDia, bloqueiosDia]);
  const totalReservas = linhas.filter((l) => l.estado === "reservado").length;
  const carregando = carregandoMes || carregandoDia;

  async function recarregar() {
    setErro("");
    await Promise.all([carregarMes(mesAtual), carregarDia(data)]);
  }

  async function chamarSeguro(acao: string, body?: Record<string, unknown>) {
    try {
      return await chamar(acao, body);
    } catch {
      setErro("Falha de conexão. Verifique sua internet e tente novamente.");
      return null;
    }
  }

  async function bloquearDiaInteiro() {
    const motivoRaw = window.prompt("Motivo do bloqueio do dia inteiro (opcional):");
    if (motivoRaw === null) return;
    const motivo = motivoRaw.trim() || undefined;

    setProcessando("dia");
    const r = await chamarSeguro("bloquear", { data, motivo });
    if (r?.ok) {
      await recarregar();
    } else if (r) {
      setErro(r.erro ?? "Não foi possível bloquear o dia.");
    }
    setProcessando(null);
  }

  async function bloquearHora(hora: number) {
    const motivoRaw = window.prompt(`Motivo do bloqueio às ${formatHora(hora)} (opcional):`);
    if (motivoRaw === null) return;
    const motivo = motivoRaw.trim() || undefined;

    const chave = `bloquear-${hora}`;
    setProcessando(chave);
    const r = await chamarSeguro("bloquear", { data, horaInicio: hora, horaFim: hora, motivo });
    if (r?.ok) {
      await recarregar();
    } else if (r) {
      setErro(r.erro ?? "Não foi possível bloquear este horário.");
    }
    setProcessando(null);
  }

  async function cancelar(reserva: Reserva) {
    const aviso = reserva.horario_fixo_id
      ? " O horário fixo continua ativo — isso cancela só esta semana."
      : "";
    const ok = window.confirm(
      `Cancelar a reserva de ${reserva.nome} às ${formatHora(reserva.hora_inicio)}?${aviso}`
    );
    if (!ok) return;

    const chave = `cancelar-${reserva.id}`;
    setProcessando(chave);
    const r = await chamarSeguro("cancelar", { id: reserva.id });
    if (r?.ok) {
      await recarregar();
    } else if (r) {
      setErro(r.erro ?? "Não foi possível cancelar a reserva.");
    }
    setProcessando(null);
  }

  async function desbloquear(bloqueio: Bloqueio) {
    const ok = window.confirm("Remover este bloqueio?");
    if (!ok) return;

    const chave = `desbloquear-${bloqueio.id}`;
    setProcessando(chave);
    const r = await chamarSeguro("desbloquear", { id: bloqueio.id });
    if (r?.ok) {
      await recarregar();
    } else if (r) {
      setErro(r.erro ?? "Não foi possível remover o bloqueio.");
    }
    setProcessando(null);
  }

  // Casas em branco antes do dia 1 pra alinhar com o dia da semana correto.
  const celulas = useMemo(() => {
    const totalDias = Number(ultimoDiaMes(mesAtual).slice(8, 10));
    const offset = weekdayOf(primeiroDiaMes(mesAtual));
    const out: (string | null)[] = Array.from({ length: offset }, () => null);
    for (let dia = 1; dia <= totalDias; dia++) {
      out.push(`${mesAtual}-${String(dia).padStart(2, "0")}`);
    }
    return out;
  }, [mesAtual]);

  return (
    <main className="page-enter mx-auto max-w-2xl px-4 py-8">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-3xl tracking-wide text-cream">Agenda</h1>
        <button
          type="button"
          onClick={irParaHoje}
          className="card-tap rounded-lg border border-madeira-3 px-3 py-1.5 text-xs text-cream-dim"
        >
          Hoje
        </button>
      </div>

      {/* Calendário do mês — dias com reserva ganham um ponto âmbar; o
          selecionado preenche a célula, hoje ganha um anel sutil. */}
      <div className="card mt-5 p-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => selecionarMes(addMeses(mesAtual, -1))}
            aria-label="Mês anterior"
            className="card-tap grid h-9 w-9 place-items-center rounded-full border border-madeira-3 text-cream-dim"
          >
            ‹
          </button>
          <p className="font-display text-sm tracking-wide text-cream">{rotuloMes(mesAtual)}</p>
          <button
            type="button"
            onClick={() => selecionarMes(addMeses(mesAtual, 1))}
            aria-label="Mês seguinte"
            className="card-tap grid h-9 w-9 place-items-center rounded-full border border-madeira-3 text-cream-dim"
          >
            ›
          </button>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[0.65rem] text-cream-dim">
          {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {celulas.map((d, i) => {
            if (!d) return <span key={`vazio-${i}`} />;
            const resumo = resumoMes.get(d);
            const selecionado = d === data;
            const ehHoje = d === hoje;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setData(d)}
                className={`card-tap relative flex aspect-square min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-sm transition-colors ${
                  selecionado
                    ? "btn-gold font-semibold"
                    : resumo?.bloqueadoDiaInteiro
                      ? "bg-croceta/15 text-croceta"
                      : "text-cream hover:bg-madeira-2"
                } ${ehHoje && !selecionado ? "ring-1 ring-amber/60" : ""}`}
              >
                <span className="nums">{Number(d.slice(8, 10))}</span>
                {!selecionado && (resumo?.total ?? 0) > 0 && (
                  <span className="flex items-center gap-0.5">
                    {resumo?.temFixo && <Repeat size={8} aria-hidden className="text-amber" />}
                    <span className="h-1 w-1 rounded-full bg-amber" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={bloquearDiaInteiro}
        disabled={processando !== null}
        className="mt-4 w-full rounded-lg border border-croceta px-4 py-2.5 text-sm font-semibold text-croceta transition-transform active:scale-[0.98] disabled:opacity-50"
      >
        {processando === "dia" ? "Bloqueando dia…" : "Bloquear este dia inteiro"}
      </button>

      {erro && (
        <p className="mt-4 rounded-xl border border-croceta/40 bg-croceta/10 p-3 text-sm text-croceta" role="alert">
          {erro}
        </p>
      )}

      {carregando ? (
        <p className="mt-8 text-center text-cream-dim">Carregando…</p>
      ) : linhas.length === 0 ? (
        <div className="enamel--free mt-6 rounded-xl p-8 text-center">
          <p className="text-cream">Nenhum horário de funcionamento configurado para este dia.</p>
        </div>
      ) : (
        <>
          {totalReservas === 0 && (
            <p className="mt-6 text-center text-sm text-cream-dim">
              Nenhuma reserva para este dia. Agenda livre.
            </p>
          )}

          <ul className="mt-4 space-y-3">
            {linhas.map((linha) => (
              <li
                key={linha.hora}
                className="enamel--free relative rounded-xl p-4"
              >
                {linha.estado === "livre" && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="nums text-xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
                      {formatHora(linha.hora)}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="pill pill--ok">Livre</span>
                      <button
                        type="button"
                        onClick={() => bloquearHora(linha.hora)}
                        disabled={processando !== null}
                        className="btn-outline rounded-lg px-3 py-1.5 text-xs disabled:opacity-50"
                      >
                        {processando === `bloquear-${linha.hora}` ? "Bloqueando…" : "Bloquear"}
                      </button>
                    </div>
                  </div>
                )}

                {linha.estado === "reservado" && (
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="nums text-xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
                        {formatHora(linha.hora)}
                      </span>
                      {linha.reserva ? (
                        <>
                          <p className="mt-1 text-cream">{linha.reserva.nome}</p>
                          <p className="text-sm text-cream-dim">
                            {formatPhone(linha.reserva.telefone)}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span className={`pill ${statusInfo(linha.reserva.status).pillClass}`}>
                              {statusInfo(linha.reserva.status).label}
                            </span>
                            {linha.reserva.horario_fixo_id && (
                              <span className="pill flex items-center gap-1 border border-amber/40 text-amber">
                                <Repeat size={11} aria-hidden /> Fixo
                              </span>
                            )}
                            <span className="nums text-xs text-amber">
                              {formatBRL(linha.reserva.valor_centavos)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <span className="pill pill--dim mt-1">Reservado</span>
                      )}
                    </div>
                    {linha.reserva && (
                      <button
                        type="button"
                        onClick={() => linha.reserva && cancelar(linha.reserva)}
                        disabled={processando !== null}
                        className="shrink-0 rounded-lg border border-croceta px-3 py-1.5 text-xs font-semibold text-croceta transition-transform active:scale-[0.98] disabled:opacity-50"
                      >
                        {processando === `cancelar-${linha.reserva.id}` ? "Cancelando…" : "Cancelar"}
                      </button>
                    )}
                  </div>
                )}

                {linha.estado === "bloqueado" && (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="nums text-xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
                        {formatHora(linha.hora)}
                      </span>
                      <p className="mt-1.5">
                        <span className="pill pill--no">
                          {linha.bloqueio?.motivo ? linha.bloqueio.motivo : "Bloqueado"}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => linha.bloqueio && desbloquear(linha.bloqueio)}
                      disabled={processando !== null || !linha.bloqueio}
                      className="btn-outline shrink-0 rounded-lg px-3 py-1.5 text-xs disabled:opacity-50"
                    >
                      {processando === `desbloquear-${linha.bloqueio?.id}` ? "Removendo…" : "Desbloquear"}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
