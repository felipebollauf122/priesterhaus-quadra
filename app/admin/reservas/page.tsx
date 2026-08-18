"use client";
import { useEffect, useMemo, useState } from "react";
import { useAdminAuth } from "@/lib/admin-context";
import { formatBRL } from "@/lib/money";
import { formatFaixaHoras } from "@/lib/horas";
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
  criada_em: string;
  cancelada_em: string | null;
  cancelada_por: string | null;
  quadra_id: string;
};

type Grupo = {
  grupoId: string;
  codigo: string;
  data: string;
  horas: number[];
  nome: string;
  telefone: string;
  status: StatusReserva;
  valorTotalCentavos: number;
  linhas: Reserva[];
};

type Filtro = "hoje" | "proximas" | "todas";

const campoCls =
  "mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream focus:border-amber";

const STATUS_INFO: Record<StatusReserva, { label: string; className: string }> = {
  confirmada: { label: "Confirmada", className: "text-musgo" },
  pendente: { label: "Pendente", className: "text-amber" },
  cancelada: { label: "Cancelada", className: "text-cream-dim line-through" },
  expirada: { label: "Expirada", className: "text-cream-dim" },
};

const FILTROS: { key: Filtro; label: string }[] = [
  { key: "hoje", label: "Hoje" },
  { key: "proximas", label: "Próximas" },
  { key: "todas", label: "Todas" },
];

const HORAS_OPCOES = Array.from({ length: 24 }, (_, h) => h);

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(dt);
  return `${dow.replace(".", "")}, ${num}`;
}

function statusDoGrupo(linhas: Reserva[]): StatusReserva {
  if (linhas.every((l) => l.status === "cancelada")) return "cancelada";
  if (linhas.some((l) => l.status === "confirmada")) return "confirmada";
  if (linhas.some((l) => l.status === "pendente")) return "pendente";
  return linhas[0].status;
}

function agrupar(reservas: Reserva[]): Grupo[] {
  const mapa = new Map<string, Reserva[]>();
  for (const r of reservas) {
    const arr = mapa.get(r.grupo_id) ?? [];
    arr.push(r);
    mapa.set(r.grupo_id, arr);
  }
  return Array.from(mapa.values())
    .map((linhas) => {
      const first = linhas[0];
      const horas = linhas.map((l) => l.hora_inicio).sort((a, b) => a - b);
      return {
        grupoId: first.grupo_id,
        codigo: first.codigo,
        data: first.data,
        horas,
        nome: first.nome,
        telefone: first.telefone,
        status: statusDoGrupo(linhas),
        valorTotalCentavos: linhas.reduce((s, l) => s + l.valor_centavos, 0),
        linhas,
      };
    })
    .sort((a, b) =>
      (a.data + String(a.horas[0]).padStart(2, "0")).localeCompare(
        b.data + String(b.horas[0]).padStart(2, "0")
      )
    );
}

function mensagemErroCriar(erro?: string): string {
  switch (erro) {
    case "slot_ocupado":
      return "Esse horário já está ocupado.";
    case "horarios_nao_contiguos":
      return "As horas precisam ser seguidas, sem intervalos.";
    case "duracao_invalida":
      return "Quantidade de horas inválida.";
    case "slot_invalido":
      return "Horário inválido.";
    case "telefone_invalido":
      return "Telefone inválido.";
    case "nome_obrigatorio":
      return "Informe o nome.";
    default:
      return "Não foi possível criar a reserva.";
  }
}

export default function AdminReservas() {
  const { chamar } = useAdminAuth();
  const hoje = todayInSP(new Date());

  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarregar, setErroCarregar] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("proximas");
  const [busca, setBusca] = useState("");

  const [cancelandoId, setCancelandoId] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState("");

  const [mostrarForm, setMostrarForm] = useState(false);
  const [formData, setFormData] = useState(hoje);
  const [horaInicial, setHoraInicial] = useState(19);
  const [qtdHoras, setQtdHoras] = useState(1);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tipoJogo, setTipoJogo] = useState("");
  const [observacao, setObservacao] = useState("");
  const [erroForm, setErroForm] = useState("");
  const [criando, setCriando] = useState(false);
  const [sucesso, setSucesso] = useState<{ codigo: string } | null>(null);

  async function carregar(f: Filtro) {
    setCarregando(true);
    setErroCarregar("");
    try {
      const params: Record<string, unknown> = {};
      if (f === "hoje") params.data = hoje;
      const resp = await chamar("listar", params);
      setReservas(Array.isArray(resp?.reservas) ? resp.reservas : []);
    } catch {
      setErroCarregar("Não foi possível carregar as reservas. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar(filtro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtro]);

  const grupos = useMemo(() => {
    let lista = agrupar(reservas);
    if (filtro === "hoje") lista = lista.filter((g) => g.data === hoje);
    else if (filtro === "proximas") lista = lista.filter((g) => g.data >= hoje);

    const buscaLower = busca.trim().toLowerCase();
    const buscaDigits = busca.replace(/\D/g, "");
    if (buscaLower) {
      lista = lista.filter((g) => {
        const nomeOk = (g.nome ?? "").toLowerCase().includes(buscaLower);
        const telOk =
          buscaDigits.length > 0 && (g.telefone ?? "").replace(/\D/g, "").includes(buscaDigits);
        return nomeOk || telOk;
      });
    }
    return lista;
  }, [reservas, filtro, busca, hoje]);

  async function cancelarGrupo(grupo: Grupo) {
    if (!confirm(`Cancelar a reserva #${grupo.codigo} de ${grupo.nome}?`)) return;
    setErroAcao("");
    setCancelandoId(grupo.grupoId);
    try {
      for (const linha of grupo.linhas) {
        if (linha.status === "cancelada") continue;
        const r = await chamar("cancelar", { id: linha.id });
        if (!r?.ok) throw new Error(r?.erro ?? "erro");
      }
      await carregar(filtro);
    } catch {
      setErroAcao("Não foi possível cancelar a reserva. Tente novamente.");
    } finally {
      setCancelandoId(null);
    }
  }

  function resetForm() {
    setFormData(hoje);
    setHoraInicial(19);
    setQtdHoras(1);
    setNome("");
    setTelefone("");
    setTipoJogo("");
    setObservacao("");
    setErroForm("");
  }

  async function criarReserva() {
    setErroForm("");
    if (!nome.trim()) {
      setErroForm("Informe o nome.");
      return;
    }
    if (!telefone.trim()) {
      setErroForm("Informe o telefone.");
      return;
    }
    const horas = Array.from({ length: qtdHoras }, (_, i) => horaInicial + i);
    setCriando(true);
    try {
      const resp = await chamar("criar-manual", {
        data: formData,
        horas,
        nome: nome.trim(),
        telefone: telefone.trim(),
        tipoJogo: tipoJogo || undefined,
        observacao: observacao.trim() || undefined,
      });
      if (resp?.ok) {
        setSucesso({ codigo: resp.codigo });
        resetForm();
        await carregar(filtro);
      } else {
        setErroForm(mensagemErroCriar(resp?.error));
      }
    } catch {
      setErroForm("Erro de conexão. Tente novamente.");
    } finally {
      setCriando(false);
    }
  }

  const horasPreview = Array.from({ length: qtdHoras }, (_, i) => horaInicial + i);

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-3xl tracking-wide text-cream">Reservas</h1>

      {/* Filtros */}
      <div className="mt-5 flex gap-2">
        {FILTROS.map((op) => (
          <button
            key={op.key}
            onClick={() => setFiltro(op.key)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold tracking-wide ${
              filtro === op.key ? "brass" : "border border-madeira-3 text-cream-dim"
            }`}
          >
            {op.label}
          </button>
        ))}
      </div>

      <input
        type="text"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar por nome ou telefone"
        className={`${campoCls} mt-3`}
      />

      <button
        onClick={() => {
          setSucesso(null);
          setMostrarForm((v) => !v);
        }}
        className="brass mt-4 w-full rounded-xl px-4 py-3 text-center font-display text-lg tracking-wide"
      >
        {mostrarForm ? "Fechar formulário" : "+ Nova reserva"}
      </button>

      {mostrarForm && (
        <div className="enamel--free bolt relative mt-4 rounded-xl p-5 pt-7">
          <span className="b3" aria-hidden />
          <span className="b4" aria-hidden />

          {sucesso ? (
            <div className="text-center">
              <p className="text-cream">Reserva criada com sucesso!</p>
              <p className="mt-2 font-display text-3xl nums text-amber">#{sucesso.codigo}</p>
              <button
                onClick={() => setSucesso(null)}
                className="mt-4 text-sm text-cream-dim underline"
              >
                Criar outra reserva
              </button>
            </div>
          ) : (
            <>
              <label className="block text-sm text-cream-dim">
                Data
                <input
                  type="date"
                  value={formData}
                  onChange={(e) => setFormData(e.target.value)}
                  className={campoCls}
                />
              </label>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="block text-sm text-cream-dim">
                  Hora inicial
                  <select
                    value={horaInicial}
                    onChange={(e) => setHoraInicial(Number(e.target.value))}
                    className={campoCls}
                  >
                    {HORAS_OPCOES.map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, "0")}:00
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm text-cream-dim">
                  Quantidade de horas
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={qtdHoras}
                    onChange={(e) => setQtdHoras(Math.max(1, Number(e.target.value) || 1))}
                    className={campoCls}
                  />
                </label>
              </div>
              <p className="mt-2 text-xs text-cream-dim">
                Faixa: <span className="nums text-amber">{formatFaixaHoras(horasPreview)}</span>
              </p>

              <label className="mt-4 block text-sm text-cream-dim">
                Nome
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className={campoCls}
                />
              </label>

              <label className="mt-4 block text-sm text-cream-dim">
                Telefone
                <input
                  type="tel"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className={campoCls}
                />
              </label>

              <label className="mt-4 block text-sm text-cream-dim">
                Tipo de jogo
                <select
                  value={tipoJogo}
                  onChange={(e) => setTipoJogo(e.target.value)}
                  className={campoCls}
                >
                  <option value="">Não informado</option>
                  <option value="futebol">Futebol</option>
                  <option value="volei">Vôlei</option>
                  <option value="outro">Outro</option>
                </select>
              </label>

              <label className="mt-4 block text-sm text-cream-dim">
                Observação
                <textarea
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  rows={3}
                  className={campoCls}
                />
              </label>

              {erroForm && <p className="mt-4 text-sm text-croceta">{erroForm}</p>}

              <button
                onClick={criarReserva}
                disabled={criando}
                className="brass mt-6 w-full rounded-xl px-4 py-3 text-center font-display text-lg tracking-wide disabled:opacity-60"
              >
                {criando ? "Criando…" : "Criar reserva"}
              </button>
            </>
          )}
        </div>
      )}

      {/* Lista */}
      <div className="mt-6">
        {carregando ? (
          <p className="text-center text-cream-dim">Carregando…</p>
        ) : erroCarregar ? (
          <p className="text-center text-croceta">{erroCarregar}</p>
        ) : grupos.length === 0 ? (
          <p className="text-center text-cream-dim">Nenhuma reserva encontrada.</p>
        ) : (
          <>
            {erroAcao && <p className="mb-3 text-sm text-croceta">{erroAcao}</p>}
            <ul className="space-y-3">
              {grupos.map((g) => {
                const info = STATUS_INFO[g.status];
                return (
                  <li key={g.grupoId} className="enamel--free bolt relative rounded-xl p-4 pt-6">
                    <span className="b3" aria-hidden />
                    <span className="b4" aria-hidden />
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-xl nums text-cream">
                          {formatFaixaHoras(g.horas)}
                        </p>
                        <p className="text-sm capitalize text-amber">{rotuloData(g.data)}</p>
                        <p className="mt-1 text-cream">{g.nome}</p>
                        <p className="text-sm text-cream-dim">{formatPhone(g.telefone)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[0.65rem] text-cream-dim">#{g.codigo}</p>
                        <p className={`mt-1 text-sm font-semibold ${info.className}`}>
                          {info.label}
                        </p>
                        <p className="mt-1 font-display text-lg nums text-cream">
                          {formatBRL(g.valorTotalCentavos)}
                        </p>
                      </div>
                    </div>
                    {g.status !== "cancelada" && (
                      <button
                        onClick={() => cancelarGrupo(g)}
                        disabled={cancelandoId === g.grupoId}
                        className="mt-3 w-full rounded-lg border border-croceta py-2 text-sm font-semibold text-croceta disabled:opacity-60"
                      >
                        {cancelandoId === g.grupoId ? "Cancelando…" : "Cancelar"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
