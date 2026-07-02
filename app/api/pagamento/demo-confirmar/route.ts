import { NextRequest, NextResponse } from "next/server";
import { isDemoMode } from "@/lib/payments";
import { confirmarReservaPorPagamento } from "@/lib/reservations";

/**
 * Demo-only endpoint: simulates a paid Pix so the preview flow reaches the
 * confirmation screen. Disabled (404) when real Mercado Pago credentials exist,
 * so it can never confirm a real, unpaid reservation in production.
 */
export async function POST(req: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json({ error: "não encontrado" }, { status: 404 });
  }
  const { reservaId } = await req.json().catch(() => ({}));
  if (!reservaId) {
    return NextResponse.json({ error: "reservaId ausente" }, { status: 400 });
  }
  await confirmarReservaPorPagamento({ reservaId });
  return NextResponse.json({ ok: true });
}
