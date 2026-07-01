import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = supabaseAdmin();
  const { data } = await db.from("reservas").select("status").eq("id", id).maybeSingle();
  if (!data) return NextResponse.json({ error: "não encontrada" }, { status: 404 });
  return NextResponse.json({ status: data.status });
}
