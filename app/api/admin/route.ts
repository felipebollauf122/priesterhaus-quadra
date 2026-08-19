import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getAdminFromRequest } from "@/lib/admin-auth";
import { criarReservaManual, cancelarReserva } from "@/lib/reservations";
import { criarBloqueio, removerBloqueio } from "@/lib/bloqueios";
import {
  listarHorariosFixos, criarHorarioFixo, atualizarHorarioFixo,
  removerHorarioFixo, gerarOcorrenciasHorariosFixos,
} from "@/lib/horarios-fixos";
import { getConfiguracaoReserva, atualizarConfiguracaoReserva } from "@/lib/configuracoes";
import { getQuadraAtiva } from "@/lib/quadras";
import { getRelatorio } from "@/lib/relatorios";
import { registrarLog } from "@/lib/logs";
import { todayInSP } from "@/lib/datetime";
import { getHorariosFuncionamento } from "@/lib/horarios";
import { slotsForDate } from "@/lib/slots";

export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: "não autorizado" }, { status: 401 });

  const b = await req.json().catch(() => ({}));
  const db = supabaseAdmin();

  switch (b.acao) {
    case "listar": {
      let query = db.from("reservas").select("*")
        .gte("data", b.data ?? "1900-01-01");
      if (b.ate) query = query.lte("data", b.ate);
      const { data } = await query.order("data").order("hora_inicio");
      return NextResponse.json({ reservas: data ?? [] });
    }

    case "dashboard": {
      const hoje = todayInSP(new Date());
      const [ano, mes] = hoje.split("-").map(Number);
      const mesInicio = `${hoje.slice(0, 7)}-01`;
      const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
      const mesFim = `${hoje.slice(0, 7)}-${String(diasNoMes).padStart(2, "0")}`;

      const [horarios, { data: deHoje }, { data: proximas }, { data: doMes }] = await Promise.all([
        getHorariosFuncionamento(db),
        db.from("reservas").select("grupo_id, valor_centavos, status").eq("data", hoje)
          .in("status", ["confirmada", "pendente"]),
        db.from("reservas")
          .select("grupo_id, data, hora_inicio, nome, telefone, valor_centavos")
          .eq("status", "confirmada").gte("data", hoje)
          .order("data").order("hora_inicio").limit(60),
        db.from("reservas").select("data, valor_centavos")
          .eq("status", "confirmada").gte("data", mesInicio).lte("data", mesFim),
      ]);

      const confirmadasHoje = (deHoje ?? []).filter((r) => r.status === "confirmada");
      const horasDisponiveisHoje = slotsForDate(hoje, horarios).length;

      // Group upcoming rows into reservations (one entry per grupo_id).
      const grupos = new Map<string, { data: string; horas: number[]; nome: string; telefone: string; totalCentavos: number }>();
      for (const r of proximas ?? []) {
        const g = grupos.get(r.grupo_id);
        if (g) {
          g.horas.push(r.hora_inicio);
          g.totalCentavos += r.valor_centavos;
        } else {
          grupos.set(r.grupo_id, {
            data: r.data, horas: [r.hora_inicio], nome: r.nome,
            telefone: r.telefone, totalCentavos: r.valor_centavos,
          });
        }
      }
      const proximasReservas = [...grupos.values()].slice(0, 5);

      const serieMes = Array.from({ length: diasNoMes }, (_, i) => ({ dia: i + 1, centavos: 0 }));
      for (const r of doMes ?? []) {
        const dia = Number(r.data.slice(8, 10));
        if (serieMes[dia - 1]) serieMes[dia - 1].centavos += r.valor_centavos;
      }

      return NextResponse.json({
        faturadoHojeCentavos: confirmadasHoje.reduce((s, r) => s + r.valor_centavos, 0),
        reservasHoje: new Set((deHoje ?? []).map((r) => r.grupo_id)).size,
        horasAlugadasHoje: confirmadasHoje.length,
        horasDisponiveisHoje,
        taxaOcupacaoHoje: horasDisponiveisHoje > 0 ? confirmadasHoje.length / horasDisponiveisHoje : 0,
        proximaReserva: proximasReservas[0] ?? null,
        proximasReservas,
        faturamentoMesCentavos: (doMes ?? []).reduce((s, r) => s + r.valor_centavos, 0),
        serieMes,
      });
    }

    case "criar-manual": {
      const r = await criarReservaManual({
        data: b.data, horas: b.horas ?? [b.hora], nome: b.nome,
        telefone: b.telefone, tipoJogo: b.tipoJogo, observacao: b.observacao,
      }, db);
      if (!r.ok) return NextResponse.json({ ok: false, error: r.erro }, { status: 400 });
      await registrarLog(admin.id, "RESERVA_CRIADA_MANUAL", "reserva", r.grupoId, { horas: b.horas });
      return NextResponse.json({ ok: true, grupoId: r.grupoId, codigo: r.codigo });
    }

    case "cancelar": {
      const r = await cancelarReserva(b.id, admin.id, db);
      if (r.ok) await registrarLog(admin.id, "RESERVA_CANCELADA", "reserva", b.id);
      return NextResponse.json(r);
    }

    case "bloquear": {
      const r = await criarBloqueio({
        data: b.data, horaInicio: b.horaInicio, horaFim: b.horaFim,
        motivo: b.motivo, criadoPor: admin.id,
      }, db);
      if (r.ok) await registrarLog(admin.id, "DATA_BLOQUEADA", "bloqueio", b.data, { horaInicio: b.horaInicio, horaFim: b.horaFim });
      return NextResponse.json(r);
    }

    case "desbloquear": {
      const r = await removerBloqueio(b.id, db);
      if (r.ok) await registrarLog(admin.id, "BLOQUEIO_REMOVIDO", "bloqueio", b.id);
      return NextResponse.json(r);
    }

    case "listar-bloqueios": {
      let query = db.from("bloqueios").select("*")
        .gte("data", b.data ?? todayInSP(new Date()));
      if (b.ate) query = query.lte("data", b.ate);
      const { data } = await query.order("data");
      return NextResponse.json({ bloqueios: data ?? [] });
    }

    case "relatorio": {
      const relatorio = await getRelatorio(b.inicio, b.fim, db);
      return NextResponse.json(relatorio);
    }

    case "configuracoes-get": {
      const [config, quadra] = await Promise.all([
        getConfiguracaoReserva(db), getQuadraAtiva(db),
      ]);
      return NextResponse.json({ ...config, precoHoraCentavos: quadra.preco_hora_centavos, quadraId: quadra.id });
    }

    case "notificacoes-listar": {
      const { data, count } = await db.from("notificacoes_admin")
        .select("*", { count: "exact" }).order("criada_em", { ascending: false }).limit(30);
      const naoLidas = (data ?? []).filter((n) => !n.lida).length;
      return NextResponse.json({ notificacoes: data ?? [], total: count ?? 0, naoLidas });
    }

    case "notificacoes-marcar-lida": {
      const q = db.from("notificacoes_admin").update({ lida: true });
      const { error } = b.todas ? await q.eq("lida", false) : await q.eq("id", b.id);
      return NextResponse.json({ ok: !error });
    }

    case "push-subscribe": {
      const { endpoint, keys, plataforma } = b;
      if (!endpoint || !keys?.p256dh || !keys?.auth) {
        return NextResponse.json({ ok: false, error: "inscrição inválida" }, { status: 400 });
      }
      const { error } = await db.from("push_subscriptions").upsert(
        {
          endpoint, p256dh: keys.p256dh, auth: keys.auth,
          admin_id: admin.id, plataforma: plataforma ?? null,
          atualizada_em: new Date().toISOString(),
        },
        { onConflict: "endpoint" },
      );
      return NextResponse.json({ ok: !error });
    }

    case "push-unsubscribe": {
      await db.from("push_subscriptions").delete().eq("endpoint", b.endpoint).eq("admin_id", admin.id);
      return NextResponse.json({ ok: true });
    }

    case "horarios-fixos-listar": {
      const horariosFixos = await listarHorariosFixos(db);
      return NextResponse.json({ horariosFixos });
    }

    case "horarios-fixos-criar": {
      const r = await criarHorarioFixo({
        diaSemana: b.diaSemana, horaInicio: b.horaInicio, horaFim: b.horaFim,
        nome: b.nome, telefone: b.telefone, tipoJogo: b.tipoJogo,
        observacao: b.observacao, criadoPor: admin.id,
      }, db);
      if (r.ok) await registrarLog(admin.id, "HORARIO_FIXO_CRIADO", "horario_fixo", r.id, b);
      return NextResponse.json(r);
    }

    case "horarios-fixos-atualizar": {
      const r = await atualizarHorarioFixo(b.id, b.ativo, db);
      if (r.ok) await registrarLog(admin.id, "HORARIO_FIXO_ATUALIZADO", "horario_fixo", b.id, { ativo: b.ativo });
      return NextResponse.json(r);
    }

    case "horarios-fixos-remover": {
      const r = await removerHorarioFixo(b.id, db);
      if (r.ok) await registrarLog(admin.id, "HORARIO_FIXO_REMOVIDO", "horario_fixo", b.id);
      return NextResponse.json(r);
    }

    case "horarios-fixos-gerar": {
      const resumo = await gerarOcorrenciasHorariosFixos(db);
      await registrarLog(admin.id, "HORARIOS_FIXOS_GERADOS", "horario_fixo", undefined, resumo);
      return NextResponse.json({ ok: true, ...resumo });
    }

    case "configuracoes-set": {
      if (b.precoHoraCentavos !== undefined) {
        await db.from("quadras").update({ preco_hora_centavos: b.precoHoraCentavos, atualizada_em: new Date().toISOString() })
          .eq("id", b.quadraId);
      }
      const r = await atualizarConfiguracaoReserva({
        horasMinimas: b.horasMinimas, horasMaximas: b.horasMaximas,
      }, db);
      if (r.ok) await registrarLog(admin.id, "CONFIGURACAO_ATUALIZADA", "configuracoes", undefined, b);
      return NextResponse.json(r);
    }

    default:
      return NextResponse.json({ error: "ação desconhecida" }, { status: 400 });
  }
}
