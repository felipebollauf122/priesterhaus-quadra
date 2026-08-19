import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { gerarOcorrenciasHorariosFixos } from "@/lib/horarios-fixos";

export async function GET(req: NextRequest) {
  // Vercel Cron sends Authorization: Bearer <CRON_SECRET>
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const resumo = await gerarOcorrenciasHorariosFixos(supabaseAdmin());
  return NextResponse.json({ ok: true, ...resumo });
}
