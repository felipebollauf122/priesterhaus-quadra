"use client";
import { useEffect, useMemo, useState } from "react";
import { useAdminAuth } from "@/lib/admin-context";
import { formatBRL } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { todayInSP } from "@/lib/datetime";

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

function formatHora(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}

function addDias(data: string, delta: number): string {
  const dt = new Date(`${data}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "UTC" }).format(dt);
}

function statusInfo(status: StatusReserva): { label: string; cls: string } {
  switch (status) {
    case "confirmada":
      return { label: "Confirmada", cls: "text-musgo" };
    case "pendente":
      return { label: "Pendente", cls: "text-amber" };
    case "cancelada":
      return { label: "Cancelada", cls: "text-croceta" };
    case "expirada":
      return { label: "Expirada", cls: "text-cream-dim" };
    default:
      return { label: status, cls: "text-cream-dim" };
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

export default function AdminAgenda() {
  const { chamar } = useAdminAuth();
  const [data, setData] = useState(() => todayInSP(new Date()));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [bloqueios, setBloqueios] = useState<Bloqueio[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [processando, setProcessando] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      setCarregando(true);
      setErro("");
      try {
        const [dispJson, listarResp, bloqueiosResp] = await Promise.all([
          fetch(`/api/disponibilidade?data=${data}`).then((r) => r.json()),
          chamar("listar", { data }),
          chamar("listar-bloqueios", { data }),
        ]);
        if (cancelado) return;

        if (!dispJson || dispJson.error) {
          setErro("Não foi possível carregar a agenda deste dia.");
          setSlots([]);
          setReservas([]);
          setBloqueios([]);
          return;
        }

        setSlots(dispJson.slots ?? []);
        setReservas(
          ((listarResp?.reservas ?? []) as Reserva[]).filter((r) => r.data === data)
        );
        setBloqueios(
          ((bloqueiosResp?.bloqueios ?? []) as Bloqueio[]).filter((b) => b.data === data)
        );
      } catch {
        if (cancelado) return;
        setErro("Falha de conexão. Verifique sua internet e tente novamente.");
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }

    carregar();
    return () => {
      cancelado = true;
    };
  }, [data]);

  const linhas = useMemo(() => montarLinhas(slots, reservas, bloqueios), [slots, reservas, bloqueios]);
  const totalReservas = linhas.filter((l) => l.estado === "reservado").length;

  async function recarregar() {
    // dispara o mesmo efeito trocando a referência não é possível diretamente,
    // então refazemos a busca chamando os mesmos endpoints e atualizando os estados.
    setErro("");
    try {
      const [dispJson, listarResp, bloqueiosResp] = await Promise.all([
        fetch(`/api/disponibilidade?data=${data}`).then((r) => r.json()),
        chamar("listar", { data }),
        chamar("listar-bloqueios", { data }),
      ]);
      if (!dispJson || dispJson.error) {
        setErro("Não foi possível atualizar a agenda deste dia.");
        return;
      }
      setSlots(dispJson.slots ?? []);
      setReservas(((listarResp?.reservas ?? []) as Reserva[]).filter((r) => r.data === data));
      setBloqueios(((bloqueiosResp?.bloqueios ?? []) as Bloqueio[]).filter((b) => b.data === data));
    } catch {
      setErro("Falha de conexão. Verifique sua internet e tente novamente.");
    }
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
    const ok = window.confirm(
      `Cancelar a reserva de ${reserva.nome} às ${formatHora(reserva.hora_inicio)}?`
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

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-3xl tracking-wide text-cream">Agenda</h1>

      <div className="mt-6 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setData((d) => addDias(d, -1))}
          className="rounded-lg border border-madeira-3 px-3 py-2 text-sm text-cream-dim"
        >
          ‹ dia anterior
        </button>
        <input
          type="date"
          value={data}
          onChange={(e) => e.target.value && setData(e.target.value)}
          className="nums rounded-lg border border-madeira-3 bg-brasa px-3 py-2 text-center text-cream"
        />
        <button
          type="button"
          onClick={() => setData((d) => addDias(d, 1))}
          className="rounded-lg border border-madeira-3 px-3 py-2 text-sm text-cream-dim"
        >
          dia seguinte ›
        </button>
      </div>

      <button
        type="button"
        onClick={bloquearDiaInteiro}
        disabled={processando !== null}
        className="mt-4 w-full rounded-lg border border-croceta px-4 py-2.5 text-sm font-semibold text-croceta disabled:opacity-50"
      >
        {processando === "dia" ? "Bloqueando dia…" : "Bloquear dia inteiro"}
      </button>

      {erro && (
        <p className="mt-4 rounded-lg border border-croceta/40 bg-croceta/10 p-3 text-sm text-croceta" role="alert">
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
                className="enamel--free bolt relative rounded-xl p-4 pt-5"
              >
                <span className="b3" aria-hidden />
                <span className="b4" aria-hidden />

                {linha.estado === "livre" && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display nums text-xl text-cream">
                      {formatHora(linha.hora)}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-sm text-cream-dim">Livre</span>
                      <button
                        type="button"
                        onClick={() => bloquearHora(linha.hora)}
                        disabled={processando !== null}
                        className="rounded-lg border border-amber px-3 py-1.5 text-xs font-semibold text-amber disabled:opacity-50"
                      >
                        {processando === `bloquear-${linha.hora}` ? "Bloqueando…" : "Bloquear"}
                      </button>
                    </div>
                  </div>
                )}

                {linha.estado === "reservado" && (
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-display nums text-xl text-cream">
                        {formatHora(linha.hora)}
                      </span>
                      {linha.reserva ? (
                        <>
                          <p className="mt-1 text-cream">{linha.reserva.nome}</p>
                          <p className="text-sm text-cream-dim">
                            {formatPhone(linha.reserva.telefone)}
                          </p>
                          <p className="mt-1 text-xs">
                            <span className={statusInfo(linha.reserva.status).cls}>
                              {statusInfo(linha.reserva.status).label}
                            </span>
                            {" · "}
                            <span className="nums text-amber">
                              {formatBRL(linha.reserva.valor_centavos)}
                            </span>
                          </p>
                        </>
                      ) : (
                        <p className="mt-1 text-sm text-cream-dim">Reservado</p>
                      )}
                    </div>
                    {linha.reserva && (
                      <button
                        type="button"
                        onClick={() => linha.reserva && cancelar(linha.reserva)}
                        disabled={processando !== null}
                        className="shrink-0 rounded-lg border border-croceta px-3 py-1.5 text-xs font-semibold text-croceta disabled:opacity-50"
                      >
                        {processando === `cancelar-${linha.reserva.id}` ? "Cancelando…" : "Cancelar"}
                      </button>
                    )}
                  </div>
                )}

                {linha.estado === "bloqueado" && (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="font-display nums text-xl text-cream">
                        {formatHora(linha.hora)}
                      </span>
                      <p className="text-sm text-cream-dim">
                        {linha.bloqueio?.motivo ? linha.bloqueio.motivo : "Bloqueado"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => linha.bloqueio && desbloquear(linha.bloqueio)}
                      disabled={processando !== null || !linha.bloqueio}
                      className="shrink-0 rounded-lg border border-amber px-3 py-1.5 text-xs font-semibold text-amber disabled:opacity-50"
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
