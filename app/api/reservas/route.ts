import { NextRequest, NextResponse } from "next/server";
import { criarReservaPendente } from "@/lib/reservations";

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ error: "json inválido" }, { status: 400 });
  const r = await criarReservaPendente({
    data: b.data, hora: Number(b.hora), nome: b.nome,
    telefone: b.telefone, tipoJogo: b.tipoJogo,
  });
  if (!r.ok) {
    const status = r.erro === "slot_ocupado" ? 409 : 400;
    return NextResponse.json({ error: r.erro }, { status });
  }
  return NextResponse.json({ id: r.id });
}
