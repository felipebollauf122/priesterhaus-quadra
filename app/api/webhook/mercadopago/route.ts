import { NextRequest, NextResponse } from "next/server";
import { getPaymentProvider } from "@/lib/payments";
import { confirmarReservaPorPagamento } from "@/lib/reservations";

export async function POST(req: NextRequest) {
  const result = await getPaymentProvider().tratarWebhook(req);
  if (result?.pago) {
    await confirmarReservaPorPagamento(result.pagamentoId);
  }
  // Always 200 so the provider stops retrying a handled event.
  return NextResponse.json({ ok: true });
}
