import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getPaymentProvider, isDemoMode } from "@/lib/payments";
import { formatBRL } from "@/lib/money";

export async function POST(req: NextRequest) {
  const { reservaId } = await req.json().catch(() => ({}));
  if (!reservaId) return NextResponse.json({ error: "reservaId ausente" }, { status: 400 });

  const db = supabaseAdmin();
  const { data: r } = await db.from("reservas").select("*").eq("id", reservaId).maybeSingle();
  if (!r || r.status !== "pendente") {
    return NextResponse.json({ error: "reserva indisponível" }, { status: 409 });
  }
  if (r.pagamento_id) {
    return NextResponse.json({ error: "pagamento_ja_iniciado" }, { status: 409 });
  }

  const charge = await getPaymentProvider().criarCobrancaPix({
    valorCentavos: r.valor_centavos,
    descricao: `Quadra Priester House ${r.data} ${r.hora_inicio}h (${formatBRL(r.valor_centavos)})`,
    referenciaExterna: r.id,
    emailPagador: undefined,
  });

  await db.from("reservas").update({ pagamento_id: charge.pagamentoId }).eq("id", r.id);
  // In demo mode there's no real webhook — tell the client to simulate payment.
  return NextResponse.json({ ...charge, demo: isDemoMode() });
}
