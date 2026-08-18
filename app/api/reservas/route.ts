import { NextRequest, NextResponse } from "next/server";
import { criarReservaGrupo } from "@/lib/reservations";

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ error: "json inválido" }, { status: 400 });

  const horas: number[] = Array.isArray(b.horas)
    ? b.horas.map(Number)
    : [Number(b.hora)]; // compat: reserva de 1 hora antiga (?hora=)

  const r = await criarReservaGrupo({
    data: b.data, horas, nome: b.nome,
    telefone: b.telefone, tipoJogo: b.tipoJogo, observacao: b.observacao,
  });
  if (!r.ok) {
    const status = r.erro === "slot_ocupado" ? 409 : 400;
    return NextResponse.json({ error: r.erro }, { status });
  }
  return NextResponse.json({
    grupoId: r.grupoId, codigo: r.codigo, valorCentavos: r.valorCentavos,
  });
}
