import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getPaymentProvider, isDemoMode } from "@/lib/payments";
import { formatBRL } from "@/lib/money";
import { formatFaixaHoras } from "@/lib/horas";

export async function POST(req: NextRequest) {
  const { grupoId } = await req.json().catch(() => ({}));
  if (!grupoId) return NextResponse.json({ error: "grupoId ausente" }, { status: 400 });

  const db = supabaseAdmin();
  const { data: linhas } = await db
    .from("reservas").select("*").eq("grupo_id", grupoId).order("hora_inicio");
  if (!linhas || linhas.length === 0) {
    return NextResponse.json({ error: "reserva indisponível" }, { status: 409 });
  }
  if (linhas.some((r) => r.status !== "pendente")) {
    return NextResponse.json({ error: "reserva indisponível" }, { status: 409 });
  }
  if (linhas.some((r) => r.pagamento_id)) {
    return NextResponse.json({ error: "pagamento_ja_iniciado" }, { status: 409 });
  }

  const valorTotal = linhas.reduce((s, r) => s + r.valor_centavos, 0);
  const horas = linhas.map((r) => r.hora_inicio);
  const primeira = linhas[0];

  const charge = await getPaymentProvider().criarCobrancaPix({
    valorCentavos: valorTotal,
    descricao: `Quadra Priester House ${primeira.data} ${formatFaixaHoras(horas)} (${formatBRL(valorTotal)})`,
    referenciaExterna: grupoId,
    emailPagador: undefined,
  });

  await db.from("reservas").update({ pagamento_id: charge.pagamentoId }).eq("grupo_id", grupoId);
  // In demo mode there's no real webhook — tell the client to simulate payment.
  return NextResponse.json({ ...charge, demo: isDemoMode() });
}
