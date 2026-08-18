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
  const { grupoId } = await req.json().catch(() => ({}));
  if (!grupoId) {
    return NextResponse.json({ error: "grupoId ausente" }, { status: 400 });
  }
  await confirmarReservaPorPagamento({ grupoId });
  return NextResponse.json({ ok: true });
}
