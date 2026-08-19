import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { enviarPushAdmin, enviarPushCliente } from "@/lib/push";
import { formatDataCompleta } from "@/lib/datetime";
import { formatFaixaHoras } from "@/lib/horas";
import { formatBRL } from "@/lib/money";
import { formatPhone } from "@/lib/phone";

export type TipoNotificacaoAdmin = "nova_venda" | "reserva_cancelada" | "pix_expirado";

/** Grava no feed do admin e dispara push pra quem tiver inscrito. Nunca lança — notificação não pode derrubar o fluxo principal. */
export async function notificarAdmin(
  tipo: TipoNotificacaoAdmin,
  titulo: string,
  mensagem: string,
  metadata?: Record<string, unknown>,
  db = supabaseAdmin(),
): Promise<void> {
  try {
    await db.from("notificacoes_admin").insert({ tipo, titulo, mensagem, metadata: metadata ?? null });
    await enviarPushAdmin({ title: titulo, body: mensagem, url: "/admin", tag: tipo });
  } catch (err) {
    console.error("[notificacoes] falha ao notificar admin:", err);
  }
}

type ReservaResumo = { nome: string; telefone: string; data: string; horas: number[]; valorCentavos: number };

export async function notificarNovaVenda(r: ReservaResumo, db = supabaseAdmin()) {
  await notificarAdmin(
    "nova_venda",
    "Nova venda! 🎉",
    `${r.nome} reservou ${formatFaixaHoras(r.horas)} em ${formatDataCompleta(r.data)} — ${formatBRL(r.valorCentavos)}`,
    { nome: r.nome, telefone: r.telefone, data: r.data, horas: r.horas, valorCentavos: r.valorCentavos },
    db,
  );
}

export async function notificarReservaCancelada(r: ReservaResumo, canceladaPorAdmin: boolean, db = supabaseAdmin()) {
  await notificarAdmin(
    "reserva_cancelada",
    "Reserva cancelada",
    `${r.nome} (${formatPhone(r.telefone)}) — ${formatFaixaHoras(r.horas)} em ${formatDataCompleta(r.data)} foi cancelada${canceladaPorAdmin ? " pelo painel" : " pelo cliente"}. Horário liberado.`,
    { nome: r.nome, telefone: r.telefone, data: r.data, horas: r.horas },
    db,
  );
}

export async function notificarPixExpirado(r: ReservaResumo, db = supabaseAdmin()) {
  await notificarAdmin(
    "pix_expirado",
    "Venda perdida — Pix não pago",
    `${r.nome} não pagou o Pix de ${formatFaixaHoras(r.horas)} em ${formatDataCompleta(r.data)} (${formatBRL(r.valorCentavos)}) a tempo. Horário liberado.`,
    { nome: r.nome, telefone: r.telefone, data: r.data, horas: r.horas, valorCentavos: r.valorCentavos },
    db,
  );
}

/** Lembrete pro cliente — 1 dia antes ou algumas horas antes, mesma mensagem, contexto diferente. */
export async function notificarClienteLembrete(
  r: ReservaResumo,
  quando: "dia_anterior" | "horas_antes",
  db = supabaseAdmin(),
) {
  const titulo = quando === "dia_anterior" ? "Sua quadra é amanhã! 🏐" : "Sua quadra é daqui a pouco! ⏰";
  const corpo = `${formatFaixaHoras(r.horas)} — ${formatDataCompleta(r.data)}. Te esperamos na Priesterhaus!`;
  try {
    await enviarPushCliente(r.telefone, { title: titulo, body: corpo, url: "/minhas-reservas", tag: `lembrete-${quando}` }, db);
  } catch (err) {
    console.error("[notificacoes] falha ao notificar cliente:", err);
  }
}
