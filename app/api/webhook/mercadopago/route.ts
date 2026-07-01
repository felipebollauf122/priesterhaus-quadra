import { NextRequest, NextResponse } from "next/server";
import { getPaymentProvider } from "@/lib/payments";
import { confirmarReservaPorPagamento } from "@/lib/reservations";

export async function POST(req: NextRequest) {
  const result = await getPaymentProvider().tratarWebhook(req);
  if (result?.pago) {
    try {
      await confirmarReservaPorPagamento({
        reservaId: result.referenciaExterna,
        pagamentoId: result.pagamentoId,
      });
    } catch (e) {
      console.error("[webhook] falha ao confirmar reserva:", e); // FIX I5: visibility
      return NextResponse.json({ ok: false }, { status: 500 }); // let MP retry
    }
  }
  // Always 200 so the provider stops retrying a handled event.
  return NextResponse.json({ ok: true });
}
