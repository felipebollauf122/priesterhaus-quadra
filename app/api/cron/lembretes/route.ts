import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { todayInSP, nextNDays, inicioSlotUTC } from "@/lib/datetime";
import { notificarClienteLembrete } from "@/lib/notifications";

// "Algumas horas antes" = dentro dessa janela do início do primeiro horário.
// Chamado por um cron externo a cada 15-30min (Vercel Hobby só permite cron
// nativo 1x/dia, não dá pra pegar o "faltam N horas" só com ele).
const JANELA_HORAS_ANTES = 3;

type Linha = { grupo_id: string; nome: string; telefone: string; data: string; hora_inicio: number; valor_centavos: number };

function agrupar(linhas: Linha[]) {
  const grupos = new Map<string, { nome: string; telefone: string; data: string; horas: number[]; valorCentavos: number }>();
  for (const r of linhas) {
    const g = grupos.get(r.grupo_id);
    if (g) { g.horas.push(r.hora_inicio); g.valorCentavos += r.valor_centavos; }
    else grupos.set(r.grupo_id, { nome: r.nome, telefone: r.telefone, data: r.data, horas: [r.hora_inicio], valorCentavos: r.valor_centavos });
  }
  return grupos;
}

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const db = supabaseAdmin();
  const hoje = todayInSP(new Date());
  const amanha = nextNDays(hoje, 2)[1];

  // Lembrete de 1 dia antes — qualquer reserva confirmada de amanhã ainda não avisada.
  const { data: doDiaAnterior } = await db
    .from("reservas")
    .select("grupo_id, nome, telefone, data, hora_inicio, valor_centavos")
    .eq("status", "confirmada").eq("data", amanha).eq("lembrete_dia_enviado", false);

  const gruposDiaAnterior = agrupar(doDiaAnterior ?? []);
  for (const [grupoId, g] of gruposDiaAnterior) {
    await notificarClienteLembrete(g, "dia_anterior", db);
    await db.from("reservas").update({ lembrete_dia_enviado: true }).eq("grupo_id", grupoId);
  }

  // Lembrete de "algumas horas antes" — reservas confirmadas de hoje cujo
  // primeiro horário cai dentro da janela a partir de agora.
  const { data: deHoje } = await db
    .from("reservas")
    .select("grupo_id, nome, telefone, data, hora_inicio, valor_centavos")
    .eq("status", "confirmada").eq("data", hoje).eq("lembrete_horas_enviado", false);

  const agora = Date.now();
  const gruposHoje = agrupar(deHoje ?? []);
  let enviadosHoras = 0;
  for (const [grupoId, g] of gruposHoje) {
    const inicio = inicioSlotUTC(g.data, Math.min(...g.horas));
    const horasAteInicio = (inicio - agora) / 3_600_000;
    if (horasAteInicio > 0 && horasAteInicio <= JANELA_HORAS_ANTES) {
      await notificarClienteLembrete(g, "horas_antes", db);
      await db.from("reservas").update({ lembrete_horas_enviado: true }).eq("grupo_id", grupoId);
      enviadosHoras++;
    }
  }

  return NextResponse.json({
    ok: true,
    lembretesDiaAnterior: gruposDiaAnterior.size,
    lembretesHorasAntes: enviadosHoras,
  });
}
