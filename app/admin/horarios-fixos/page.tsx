"use client";
import { useEffect, useState } from "react";
import { useAdminAuth } from "@/lib/admin-context";
import { formatPhone } from "@/lib/phone";
import { formatFaixaHoras } from "@/lib/horas";
import { Repeat } from "lucide-react";

type HorarioFixo = {
  id: string;
  dia_semana: number;
  hora_inicio: number;
  hora_fim: number;
  nome: string;
  telefone: string;
  tipo_jogo: string | null;
  observacao: string | null;
  ativo: boolean;
};

const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const HORAS_OPCOES = Array.from({ length: 24 }, (_, h) => h);

const campoCls =
  "mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream focus:border-amber";

function mensagemErroCriar(erro?: string): string {
  switch (erro) {
    case "dia_semana_invalido":
      return "Dia da semana inválido.";
    case "faixa_horas_invalida":
      return "Faixa de horas inválida.";
    case "fora_do_horario_funcionamento":
      return "Esse horário está fora do funcionamento nesse dia.";
    case "nome_obrigatorio":
      return "Informe o nome.";
    case "telefone_invalido":
      return "Telefone inválido.";
    default:
      return "Não foi possível cadastrar o horário fixo.";
  }
}

export default function AdminHorariosFixos() {
  const { chamar } = useAdminAuth();

  const [horarios, setHorarios] = useState<HorarioFixo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarregar, setErroCarregar] = useState("");
  const [processando, setProcessando] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState("");
  const [resumoGeracao, setResumoGeracao] = useState("");

  const [mostrarForm, setMostrarForm] = useState(false);
  const [diaSemana, setDiaSemana] = useState(3);
  const [horaInicial, setHoraInicial] = useState(20);
  const [qtdHoras, setQtdHoras] = useState(1);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tipoJogo, setTipoJogo] = useState("");
  const [observacao, setObservacao] = useState("");
  const [erroForm, setErroForm] = useState("");
  const [criando, setCriando] = useState(false);

  async function carregar() {
    setCarregando(true);
    setErroCarregar("");
    try {
      const resp = await chamar("horarios-fixos-listar");
      setHorarios(Array.isArray(resp?.horariosFixos) ? resp.horariosFixos : []);
    } catch {
      setErroCarregar("Não foi possível carregar os horários fixos. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setDiaSemana(3);
    setHoraInicial(20);
    setQtdHoras(1);
    setNome("");
    setTelefone("");
    setTipoJogo("");
    setObservacao("");
    setErroForm("");
  }

  async function criarFixo() {
    setErroForm("");
    if (!nome.trim()) {
      setErroForm("Informe o nome.");
      return;
    }
    if (!telefone.trim()) {
      setErroForm("Informe o telefone.");
      return;
    }
    setCriando(true);
    try {
      const resp = await chamar("horarios-fixos-criar", {
        diaSemana,
        horaInicio: horaInicial,
        horaFim: horaInicial + qtdHoras - 1,
        nome: nome.trim(),
        telefone: telefone.trim(),
        tipoJogo: tipoJogo || undefined,
        observacao: observacao.trim() || undefined,
      });
      if (resp?.ok) {
        resetForm();
        setMostrarForm(false);
        await carregar();
      } else {
        setErroForm(mensagemErroCriar(resp?.erro));
      }
    } catch {
      setErroForm("Erro de conexão. Tente novamente.");
    } finally {
      setCriando(false);
    }
  }

  async function alternarAtivo(h: HorarioFixo) {
    setErroAcao("");
    setProcessando(`toggle-${h.id}`);
    try {
      const r = await chamar("horarios-fixos-atualizar", { id: h.id, ativo: !h.ativo });
      if (r?.ok) await carregar();
      else setErroAcao("Não foi possível atualizar o horário fixo.");
    } catch {
      setErroAcao("Falha de conexão. Tente novamente.");
    } finally {
      setProcessando(null);
    }
  }

  async function remover(h: HorarioFixo) {
    if (!confirm(`Remover o horário fixo de ${h.nome}? As reservas já geradas continuam na agenda.`)) return;
    setErroAcao("");
    setProcessando(`remover-${h.id}`);
    try {
      const r = await chamar("horarios-fixos-remover", { id: h.id });
      if (r?.ok) await carregar();
      else setErroAcao("Não foi possível remover o horário fixo.");
    } catch {
      setErroAcao("Falha de conexão. Tente novamente.");
    } finally {
      setProcessando(null);
    }
  }

  async function gerarAgora() {
    setErroAcao("");
    setResumoGeracao("");
    setProcessando("gerar");
    try {
      const r = await chamar("horarios-fixos-gerar");
      if (r?.ok) {
        const falhas = r.falhas?.length ?? 0;
        setResumoGeracao(
          falhas > 0
            ? `${r.geradas} reserva(s) gerada(s). ${falhas} não puderam ser criadas (horário já ocupado).`
            : `${r.geradas} reserva(s) gerada(s).`
        );
      } else {
        setErroAcao("Não foi possível gerar as próximas ocorrências.");
      }
    } catch {
      setErroAcao("Falha de conexão. Tente novamente.");
    } finally {
      setProcessando(null);
    }
  }

  const horasPreview = Array.from({ length: qtdHoras }, (_, i) => horaInicial + i);

  return (
    <main className="page-enter mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-3xl tracking-wide text-cream">Horários fixos</h1>
      <p className="mt-2 text-sm text-cream-dim">
        Clientes que jogam toda semana no mesmo dia e horário. As próximas 8 semanas são
        geradas automaticamente todo dia — cancele uma ocorrência na Agenda pra pular só
        aquela semana, sem afetar as seguintes.
      </p>

      <div className="mt-5 flex gap-2">
        <button
          onClick={() => {
            setMostrarForm((v) => !v);
            setResumoGeracao("");
          }}
          className="btn-gold flex-1 rounded-xl px-4 py-3 text-center font-display text-lg tracking-wide"
        >
          {mostrarForm ? "Fechar formulário" : "+ Novo horário fixo"}
        </button>
        <button
          onClick={gerarAgora}
          disabled={processando !== null}
          className="btn-outline shrink-0 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-50"
        >
          {processando === "gerar" ? "Gerando…" : "Gerar agora"}
        </button>
      </div>

      {resumoGeracao && (
        <p className="mt-3 rounded-xl border border-musgo/40 bg-musgo/10 p-3 text-sm text-musgo">
          {resumoGeracao}
        </p>
      )}
      {erroAcao && (
        <p className="mt-3 rounded-xl border border-croceta/40 bg-croceta/10 p-3 text-sm text-croceta" role="alert">
          {erroAcao}
        </p>
      )}

      {mostrarForm && (
        <div className="enamel--free pop-in relative mt-4 rounded-xl p-5">
          <label className="block text-sm text-cream-dim">
            Dia da semana
            <select
              value={diaSemana}
              onChange={(e) => setDiaSemana(Number(e.target.value))}
              className={campoCls}
            >
              {DIAS_SEMANA.map((d, i) => (
                <option key={i} value={i}>{d}</option>
              ))}
            </select>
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
                  <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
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
              placeholder="Ex.: João, Meninas do vôlei"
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
            onClick={criarFixo}
            disabled={criando}
            className="btn-gold mt-6 w-full rounded-xl px-4 py-3 text-center font-display text-lg tracking-wide disabled:opacity-60"
          >
            {criando ? "Cadastrando…" : "Cadastrar horário fixo"}
          </button>
        </div>
      )}

      <div className="mt-6">
        {carregando ? (
          <p className="text-center text-cream-dim">Carregando…</p>
        ) : erroCarregar ? (
          <p className="text-center text-croceta">{erroCarregar}</p>
        ) : horarios.length === 0 ? (
          <p className="text-center text-cream-dim">Nenhum horário fixo cadastrado.</p>
        ) : (
          <ul className="space-y-3">
            {horarios.map((h) => (
              <li key={h.id} className="enamel--free relative rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-amber">
                      <Repeat size={14} aria-hidden /> {DIAS_SEMANA[h.dia_semana]}
                    </p>
                    <p className="nums mt-0.5 text-xl text-cream" style={{ fontFamily: "Georgia, serif" }}>
                      {formatFaixaHoras(Array.from({ length: h.hora_fim - h.hora_inicio + 1 }, (_, i) => h.hora_inicio + i))}
                    </p>
                    <p className="mt-1 text-cream">{h.nome}</p>
                    <p className="text-sm text-cream-dim">{formatPhone(h.telefone)}</p>
                  </div>
                  <span className={`pill ${h.ativo ? "pill--ok" : "pill--dim"}`}>
                    {h.ativo ? "Ativo" : "Pausado"}
                  </span>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => alternarAtivo(h)}
                    disabled={processando !== null}
                    className="btn-outline flex-1 rounded-lg py-2 text-xs disabled:opacity-50"
                  >
                    {processando === `toggle-${h.id}` ? "Salvando…" : h.ativo ? "Pausar" : "Retomar"}
                  </button>
                  <button
                    onClick={() => remover(h)}
                    disabled={processando !== null}
                    className="flex-1 rounded-lg border border-croceta py-2 text-xs font-semibold text-croceta transition-transform active:scale-[0.98] disabled:opacity-50"
                  >
                    {processando === `remover-${h.id}` ? "Removendo…" : "Remover"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
