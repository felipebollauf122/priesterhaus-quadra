# Reserva de Múltiplas Horas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a customer book several hours of the court in one day (contiguous or not) as one atomic group, paying a single Pix for the total — while 1-hour booking keeps working unchanged.

**Architecture:** Keep one row per hour in `reservas`, linked by a new `grupo_id`. A Postgres function `criar_reserva_grupo` inserts all N rows in a transaction and rolls back on the first slot conflict ("all or nothing"). Payment/confirmation operate on the whole group via a shared `pagamento_id`. The UI turns the slot grid into a multi-select with a fixed summary bar.

**Tech Stack:** Next.js 16 (App Router), Supabase (Postgres + RPC), Vitest, existing lib modules (`slots`, `phone`, `money`, `reservations`, `customers`, `payments`).

## Global Constraints

- Price fixed **R$ 50,00/hour = 5000 centavos per row**; total = N × 5000, computed, never stored duplicated.
- **No maximum** number of hours per order (only bounded by the day's operating hours).
- A confirmed group counts as **+1 locação** in `clientes.total_reservas` and **+ (sum of hours' centavos)** in `total_gasto_centavos` — once per group, NOT once per hour.
- Group is **atomic**: if any hour is already taken at reservation time, none of the group's rows persist.
- Hold is **10 minutes** (`HOLD_MINUTES`), same `expira_em` for all rows of a group.
- 1-hour booking must keep working exactly as today (a list with a single hour).
- Timezone America/Sao_Paulo; `isValidSlot(data, hora)` validates each hour.
- The double-booking guard (`reservas_slot_ativo` partial unique index) is unchanged.
- Tests must not hit the real DB — inject a fake `db` (existing pattern in `tests/reservations.test.ts`).

---

## File Structure

```
supabase/migrations/0002_grupo.sql          # NEW: grupo_id column + index + criar_reserva_grupo() fn
lib/reservations.ts                          # MODIFY: criarReservaGrupo(); confirmar group; keep 1h path
lib/customers.ts                             # (unchanged — already +1/+valor per call; called once per group)
app/api/reservas/route.ts                    # MODIFY: accept horas[]; call group create
app/api/pagamento/route.ts                   # MODIFY: accept grupoId; sum total; stamp all rows
app/api/webhook/mercadopago/route.ts         # (unchanged — confirmar already group-aware via pagamento_id)
app/api/reservas/[id]/route.ts               # (unchanged — status of any row reflects group)
components/SlotGrid.tsx                       # MODIFY: multi-select (marca/desmarca)
components/SummaryBar.tsx                     # NEW: fixed bottom bar "N horários · Nh · R$ X · Reservar"
app/page.tsx                                  # MODIFY: hold selection set; render SummaryBar; route with horas
app/reservar/[data]/page.tsx                 # NEW: group details + payment (list of horas via query)
app/reservar/[data]/[hora]/page.tsx          # KEEP: 1-hour path still works (delegates to group of 1)
lib/horas.ts                                  # NEW: pure helpers (formatFaixaHoras, somaCentavos)
tests/horas.test.ts                          # NEW
tests/reservations.test.ts                   # MODIFY: add group tests
```

---

## Task 1: Pure helpers for hour lists

**Files:**
- Create: `lib/horas.ts`
- Test: `tests/horas.test.ts`

**Interfaces:**
- Produces:
  - `somaCentavos(horas: number[], precoHora: number): number`
  - `formatFaixaHoras(horas: number[]): string` — contiguous → `"19:00–22:00"`; non-contiguous → `"19:00, 21:00"`; single → `"19:00–20:00"`.
  - `saoContiguas(horas: number[]): boolean`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { somaCentavos, formatFaixaHoras, saoContiguas } from "@/lib/horas";

describe("horas", () => {
  it("soma o total em centavos", () => {
    expect(somaCentavos([19, 20, 21], 5000)).toBe(15000);
    expect(somaCentavos([19], 5000)).toBe(5000);
  });
  it("detecta horas contíguas", () => {
    expect(saoContiguas([19, 20, 21])).toBe(true);
    expect(saoContiguas([19, 21])).toBe(false);
    expect(saoContiguas([19])).toBe(true);
  });
  it("formata faixa contígua como intervalo", () => {
    // fim = última hora + 1
    expect(formatFaixaHoras([19, 20, 21])).toBe("19:00–22:00");
    expect(formatFaixaHoras([11])).toBe("11:00–12:00");
  });
  it("formata horas separadas como lista", () => {
    expect(formatFaixaHoras([19, 21])).toBe("19:00, 21:00");
  });
  it("ordena antes de formatar", () => {
    expect(formatFaixaHoras([21, 19, 20])).toBe("19:00–22:00");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/horas.test.ts`
Expected: FAIL — cannot find module `@/lib/horas`.

- [ ] **Step 3: Write minimal implementation**

```ts
function hh(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}

export function somaCentavos(horas: number[], precoHora: number): number {
  return horas.length * precoHora;
}

export function saoContiguas(horas: number[]): boolean {
  const s = [...horas].sort((a, b) => a - b);
  for (let i = 1; i < s.length; i++) {
    if (s[i] !== s[i - 1] + 1) return false;
  }
  return true;
}

export function formatFaixaHoras(horas: number[]): string {
  const s = [...horas].sort((a, b) => a - b);
  if (saoContiguas(s)) {
    return `${hh(s[0])}–${hh(s[s.length - 1] + 1)}`;
  }
  return s.map(hh).join(", ");
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/horas.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/horas.ts tests/horas.test.ts
git commit -m "feat: pure helpers for multi-hour lists"
```

---

## Task 2: Migration — grupo_id + atomic group-insert function

**Files:**
- Create: `supabase/migrations/0002_grupo.sql`

**Interfaces:**
- Produces (in the database): column `reservas.grupo_id uuid`, index, and function
  `criar_reserva_grupo(p_data date, p_horas int[], p_nome text, p_telefone text, p_tipo_jogo text, p_valor_centavos int, p_expira_em timestamptz) returns uuid` — inserts one pending row per hour sharing a new `grupo_id`, in a single transaction; raises `unique_violation` (SQLSTATE 23505) if any slot is taken, so the whole insert rolls back. Returns the new `grupo_id`.

- [ ] **Step 1: Write the migration SQL**

```sql
-- 0002_grupo.sql
alter table reservas add column if not exists grupo_id uuid;
create index if not exists reservas_grupo_idx on reservas (grupo_id);

-- Atomic multi-hour insert. Any slot conflict aborts the whole transaction.
create or replace function criar_reserva_grupo(
  p_data date,
  p_horas int[],
  p_nome text,
  p_telefone text,
  p_tipo_jogo text,
  p_valor_centavos int,
  p_expira_em timestamptz
) returns uuid
language plpgsql
as $$
declare
  v_grupo uuid := gen_random_uuid();
  v_hora int;
begin
  -- free lapsed holds for these slots so a dead hold doesn't falsely block us
  update reservas set status = 'expirada'
   where status = 'pendente'
     and data = p_data
     and hora_inicio = any(p_horas)
     and expira_em < now();

  foreach v_hora in array p_horas loop
    insert into reservas (data, hora_inicio, nome, telefone, tipo_jogo,
                          status, valor_centavos, expira_em, grupo_id)
    values (p_data, v_hora, p_nome, p_telefone, p_tipo_jogo,
            'pendente', p_valor_centavos, p_expira_em, v_grupo);
  end loop;

  return v_grupo;
end;
$$;
```

- [ ] **Step 2: Apply the migration to Supabase**

Apply `0002_grupo.sql` against the project DB (controller applies it via the pg direct connection used for `0001`, or the user runs it in the Supabase SQL editor).
Expected: column + index created; function `criar_reserva_grupo` exists.

- [ ] **Step 3: Verify atomicity by hand (SQL editor)**

```sql
-- pre-occupy 20h
insert into reservas (data, hora_inicio, nome, telefone) values ('2026-07-04', 20, 'X', '47999999999');
-- try to book 19,20,21 as a group -> must fail entirely
select criar_reserva_grupo('2026-07-04', array[19,20,21], 'Grp', '47984453086', null, 5000, now() + interval '10 min');
-- expect: ERROR unique_violation. Confirm no rows for grupo were left:
select count(*) from reservas where nome = 'Grp';  -- expect 0
-- cleanup
delete from reservas where data = '2026-07-04';
```
Expected: the `select criar_reserva_grupo(...)` errors with unique_violation; the count is 0 (rollback worked).

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0002_grupo.sql
git commit -m "feat: grupo_id column and atomic group-insert function"
```

---

## Task 3: `criarReservaGrupo` in lib/reservations.ts (group-aware confirm)

**Files:**
- Modify: `lib/reservations.ts`
- Test: `tests/reservations.test.ts` (add cases)

**Interfaces:**
- Consumes: `isValidSlot` (`@/lib/slots`), `normalizePhone` (`@/lib/phone`), `PRECO_HORA_CENTAVOS` (`@/lib/money`), `registrarReservaConfirmada` (`@/lib/customers`), `supabaseAdmin` (`@/lib/supabase/server`). Postgres RPC `criar_reserva_grupo` from Task 2.
- Produces:
  - `criarReservaGrupo(input: { data: string; horas: number[]; nome: string; telefone: string; tipoJogo?: string }, db?): Promise<{ ok: true; grupoId: string } | { ok: false; erro: string }>` — validates, calls the RPC; maps 23505 → `{ ok:false, erro:"slot_ocupado" }`.
  - Keep existing `criarReservaPendente` (1-hour) working — reimplement it as a thin wrapper over `criarReservaGrupo` with `horas: [input.hora]`, returning `{ ok:true, id }` where `id` is one row's id (query the group's first row) OR keep its current body. **Chosen: keep `criarReservaPendente` as-is (don't touch the working 1h path); add `criarReservaGrupo` alongside.**
  - Modify `confirmarReservaPorPagamento` to confirm ALL rows of the group and count the customer profile **once per group**.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { criarReservaGrupo } from "@/lib/reservations";

const rpcOk = {
  rpc: async (_fn: string, _args: any) => ({ data: "grupo-1", error: null }),
} as any;
const rpcConflict = {
  rpc: async () => ({ data: null, error: { code: "23505" } }),
} as any;

describe("criarReservaGrupo", () => {
  it("rejeita lista vazia", async () => {
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [], nome: "X", telefone: "47984453086" }, rpcOk);
    expect(r).toEqual({ ok: false, erro: "horas_vazias" });
  });
  it("rejeita hora inválida para o dia", async () => {
    // 2026-07-01 é quarta (17-21); 11 é inválido
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [17, 11], nome: "X", telefone: "47984453086" }, rpcOk);
    expect(r).toEqual({ ok: false, erro: "slot_invalido" });
  });
  it("rejeita telefone inválido", async () => {
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [17], nome: "X", telefone: "123" }, rpcOk);
    expect(r).toEqual({ ok: false, erro: "telefone_invalido" });
  });
  it("cria grupo quando válido", async () => {
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [17, 18, 19], nome: "X", telefone: "47984453086" }, rpcOk);
    expect(r).toEqual({ ok: true, grupoId: "grupo-1" });
  });
  it("mapeia 23505 para slot_ocupado", async () => {
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [17, 18], nome: "X", telefone: "47984453086" }, rpcConflict);
    expect(r).toEqual({ ok: false, erro: "slot_ocupado" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/reservations.test.ts`
Expected: FAIL — `criarReservaGrupo` is not exported.

- [ ] **Step 3: Write minimal implementation**

Add to `lib/reservations.ts` (keep existing exports):

```ts
import { isValidSlot } from "@/lib/slots";

export async function criarReservaGrupo(
  input: { data: string; horas: number[]; nome: string; telefone: string; tipoJogo?: string },
  db = supabaseAdmin(),
): Promise<{ ok: true; grupoId: string } | { ok: false; erro: string }> {
  const horas = Array.from(new Set(input.horas)).sort((a, b) => a - b);
  if (horas.length === 0) return { ok: false, erro: "horas_vazias" };
  if (!horas.every((h) => isValidSlot(input.data, h))) return { ok: false, erro: "slot_invalido" };
  const tel = normalizePhone(input.telefone);
  if (!tel) return { ok: false, erro: "telefone_invalido" };
  if (!input.nome?.trim()) return { ok: false, erro: "nome_obrigatorio" };

  const expira = new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString();
  const { data, error } = await db.rpc("criar_reserva_grupo", {
    p_data: input.data,
    p_horas: horas,
    p_nome: input.nome.trim(),
    p_telefone: tel,
    p_tipo_jogo: input.tipoJogo ?? null,
    p_valor_centavos: PRECO_HORA_CENTAVOS,
    p_expira_em: expira,
  });
  if (error) {
    if ((error as any).code === "23505") return { ok: false, erro: "slot_ocupado" };
    return { ok: false, erro: "erro_interno" };
  }
  return { ok: true, grupoId: data as string };
}
```

Then modify `confirmarReservaPorPagamento` to be group-aware — confirm all rows of the group and count once. Replace the existing function body with:

```ts
export async function confirmarReservaPorPagamento(
  ref: { reservaId?: string; pagamentoId?: string; grupoId?: string },
  db = supabaseAdmin(),
): Promise<void> {
  // Find one representative row to locate the group.
  const base = db.from("reservas").select("id, grupo_id, pagamento_id, status, telefone, nome, valor_centavos, data");
  const { data: r } = ref.grupoId
    ? await base.eq("grupo_id", ref.grupoId).limit(1).maybeSingle()
    : ref.reservaId
    ? await base.eq("id", ref.reservaId).maybeSingle()
    : await base.eq("pagamento_id", ref.pagamentoId).limit(1).maybeSingle();
  if (!r) return;

  // The group key: grupo_id if present, else the single row id.
  const filtro = r.grupo_id
    ? db.from("reservas").update({ status: "confirmada" }).eq("grupo_id", r.grupo_id).eq("status", "pendente")
    : db.from("reservas").update({ status: "confirmada" }).eq("id", r.id).eq("status", "pendente");

  // Atomically flip all pending rows of the group; only proceed to count if any transitioned.
  const { data: updated } = await filtro.select("valor_centavos, telefone, nome, data");
  if (!updated || updated.length === 0) return; // already confirmed → don't double-count

  const total = updated.reduce((s: number, row: any) => s + row.valor_centavos, 0);
  const first = updated[0] as any;
  // Count as ONE locação for the whole group, with the summed value.
  await registrarReservaConfirmada(first.telefone, first.nome, total, first.data, db);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/reservations.test.ts`
Expected: PASS (existing 3 `criarReservaPendente` tests + 5 new group tests). Also run `npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add lib/reservations.ts tests/reservations.test.ts
git commit -m "feat: criarReservaGrupo + group-aware confirmation"
```

---

## Task 4: API — `POST /api/reservas` accepts `horas[]`

**Files:**
- Modify: `app/api/reservas/route.ts`

**Interfaces:**
- Consumes: `criarReservaGrupo` (Task 3), existing `criarReservaPendente`.
- Produces: `POST /api/reservas` accepts `{ data, horas: number[], nome, telefone, tipoJogo? }` → `{ grupoId }`. Back-compat: if `hora` (number) is sent instead of `horas`, treat as `horas: [hora]`. On conflict → 409 `{ error: "slot_ocupado" }`.

- [ ] **Step 1: Rewrite the route**

```ts
import { NextRequest, NextResponse } from "next/server";
import { criarReservaGrupo } from "@/lib/reservations";

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ error: "json inválido" }, { status: 400 });

  // Back-compat: single `hora` becomes a group of one.
  const horas: number[] = Array.isArray(b.horas)
    ? b.horas.map(Number)
    : b.hora != null
    ? [Number(b.hora)]
    : [];

  const r = await criarReservaGrupo({
    data: b.data, horas, nome: b.nome, telefone: b.telefone, tipoJogo: b.tipoJogo,
  });
  if (!r.ok) {
    const status = r.erro === "slot_ocupado" ? 409 : 400;
    return NextResponse.json({ error: r.erro }, { status });
  }
  return NextResponse.json({ grupoId: r.grupoId });
}
```

- [ ] **Step 2: Typecheck + build**

Run: `npx tsc --noEmit && npm run build`
Expected: no errors; `/api/reservas` registered.

- [ ] **Step 3: Commit**

```bash
git add app/api/reservas/route.ts
git commit -m "feat: reservas API accepts multiple hours"
```

---

## Task 5: API — `POST /api/pagamento` charges the group total

**Files:**
- Modify: `app/api/pagamento/route.ts`

**Interfaces:**
- Consumes: `getPaymentProvider`, `isDemoMode` (`@/lib/payments`), `formatBRL` (`@/lib/money`), `supabaseAdmin`.
- Produces: `POST /api/pagamento` accepts `{ grupoId }` (back-compat `{ reservaId }`), sums the group's pending rows, creates one Pix for the total, stamps `pagamento_id` on all rows of the group. Returns the charge (+`demo` flag).

- [ ] **Step 1: Rewrite the route**

```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getPaymentProvider, isDemoMode } from "@/lib/payments";
import { formatBRL } from "@/lib/money";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const grupoId = body.grupoId ?? null;
  const reservaId = body.reservaId ?? null;
  if (!grupoId && !reservaId) {
    return NextResponse.json({ error: "grupoId ausente" }, { status: 400 });
  }

  const db = supabaseAdmin();
  const sel = db.from("reservas").select("id, grupo_id, data, hora_inicio, valor_centavos, status, pagamento_id");
  const { data: linhas } = grupoId
    ? await sel.eq("grupo_id", grupoId)
    : await sel.eq("id", reservaId);

  const rows = linhas ?? [];
  if (rows.length === 0 || rows.some((r) => r.status !== "pendente")) {
    return NextResponse.json({ error: "reserva indisponível" }, { status: 409 });
  }
  if (rows.some((r) => r.pagamento_id)) {
    return NextResponse.json({ error: "pagamento_ja_iniciado" }, { status: 409 });
  }

  const total = rows.reduce((s, r) => s + r.valor_centavos, 0);
  const horas = rows.map((r) => r.hora_inicio).sort((a, b) => a - b);
  const ref = rows[0].grupo_id ?? rows[0].id;

  const charge = await getPaymentProvider().criarCobrancaPix({
    valorCentavos: total,
    descricao: `Quadra Priester House ${rows[0].data} ${horas.join(",")}h (${formatBRL(total)})`,
    referenciaExterna: String(ref),
    emailPagador: undefined,
  });

  const alvo = grupoId
    ? db.from("reservas").update({ pagamento_id: charge.pagamentoId }).eq("grupo_id", grupoId)
    : db.from("reservas").update({ pagamento_id: charge.pagamentoId }).eq("id", reservaId);
  await alvo;

  return NextResponse.json({ ...charge, demo: isDemoMode() });
}
```

- [ ] **Step 2: Typecheck + build**

Run: `npx tsc --noEmit && npm run build`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app/api/pagamento/route.ts
git commit -m "feat: pagamento charges the whole group total"
```

---

## Task 6: SummaryBar + multi-select SlotGrid

**Files:**
- Create: `components/SummaryBar.tsx`
- Modify: `components/SlotGrid.tsx`

**Interfaces:**
- Consumes: `formatBRL` (`@/lib/money`), `somaCentavos` (`@/lib/horas`).
- Produces:
  - `<SummaryBar horas={number[]} preco={number} onReservar={() => void} />` — fixed bar above the bottom nav; hidden when `horas` is empty; shows `"N horários · Nh · R$ X"` + Reservar button.
  - `SlotGrid` gains `selecionadas: number[]` and `onToggle(hora: number)`; a free slot toggles selected/unselected; selected slots show an amber "selecionado" state; taken/blocked stay disabled. (Replaces the old `onPick`.)

- [ ] **Step 1: Write `components/SummaryBar.tsx`**

```tsx
"use client";
import { formatBRL } from "@/lib/money";
import { somaCentavos } from "@/lib/horas";

export function SummaryBar({
  horas, preco, onReservar,
}: { horas: number[]; preco: number; onReservar: () => void }) {
  if (horas.length === 0) return null;
  const total = somaCentavos(horas, preco);
  return (
    <div
      className="fixed inset-x-0 bottom-[58px] z-40 mx-auto max-w-md px-4 pb-2"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.5rem)" }}
    >
      <div className="flex items-center justify-between gap-3 rounded-xl border border-amber bg-madeira/95 px-4 py-3 shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur">
        <div className="nums">
          <p className="font-display text-2xl leading-none text-cream">{formatBRL(total)}</p>
          <p className="text-[0.65rem] uppercase tracking-wider text-cream-dim">
            {horas.length} {horas.length === 1 ? "horário" : "horários"} · {horas.length}h
          </p>
        </div>
        <button
          onClick={onReservar}
          className="brass rounded-lg px-5 py-2.5 font-display text-xl tracking-wide"
        >
          Reservar
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Modify `components/SlotGrid.tsx`** (change props to multi-select)

```tsx
"use client";
import type { SlotState } from "@/lib/availability";
import { formatBRL } from "@/lib/money";

export function SlotGrid({
  slots, preco, selecionadas, onToggle,
}: {
  slots: SlotState[];
  preco: number;
  selecionadas: number[];
  onToggle: (hora: number) => void;
}) {
  if (slots.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-cream-dim">
        Sem horários neste dia. Escolha outro dia acima.
      </p>
    );
  }
  const sel = new Set(selecionadas);
  return (
    <div className="grid grid-cols-2 gap-3 px-4">
      {slots.map((s) => {
        const escolhida = sel.has(s.hora);
        const rotulo = s.livre
          ? escolhida ? "Selecionado" : "Livre"
          : s.motivo === "bloqueado" ? "Indisponível" : "Reservado";
        const fim = String(s.hora + 1).padStart(2, "0");
        return (
          <button
            key={s.hora}
            disabled={!s.livre}
            aria-pressed={escolhida}
            onClick={() => onToggle(s.hora)}
            aria-label={`${s.hora}h às ${fim}h — ${rotulo}${s.livre ? `, ${formatBRL(preco)}` : ""}`}
            className={`bolt relative overflow-hidden p-3 pt-4 text-left transition active:scale-[0.97] ${
              !s.livre ? "enamel--taken cursor-not-allowed"
              : escolhida ? "enamel cursor-pointer"
              : "enamel--free cursor-pointer"
            }`}
          >
            <span className="b3" aria-hidden />
            <span className="b4" aria-hidden />
            <div className={`font-display nums text-3xl leading-none ${
              !s.livre ? "text-cream-dim" : escolhida ? "text-cream" : "text-cream"
            }`}>
              {String(s.hora).padStart(2, "0")}:00
            </div>
            <div className="mt-0.5 text-[0.65rem] uppercase tracking-wider text-cream-dim">
              até {fim}:00
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className={`text-sm font-semibold nums ${s.livre ? "text-amber" : "text-cream-dim"}`}>
                {s.livre ? formatBRL(preco) : "—"}
              </span>
              <span className={`rounded px-1.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide ${
                escolhida ? "bg-amber text-[#1c1206]"
                : s.livre ? "bg-musgo/25 text-musgo"
                : "bg-black/30 text-cream-dim"
              }`}>
                {rotulo}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: success (note: `app/page.tsx` still calls the old `onPick` and will error at build — that's fixed in Task 7; if build must pass here, do Task 6 and 7 together before building. **Do Step 3's build check at the end of Task 7.**)

- [ ] **Step 4: Commit**

```bash
git add components/SummaryBar.tsx components/SlotGrid.tsx
git commit -m "feat: multi-select slot grid and summary bar"
```

---

## Task 7: Home page holds a selection + routes to group details

**Files:**
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `SlotGrid` (multi-select), `SummaryBar`, `todayInSP`, `formatBRL`, `SlotState`.
- Produces: home keeps a `selecionadas: number[]` set; toggling updates it; changing day clears it; Reservar routes to `/reservar/${dia}?horas=19,20,21`.

- [ ] **Step 1: Rewrite `app/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";
import { DayPicker } from "@/components/DayPicker";
import { SlotGrid } from "@/components/SlotGrid";
import { SummaryBar } from "@/components/SummaryBar";
import { todayInSP } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";
import type { SlotState } from "@/lib/availability";

function rotuloDia(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(dt);
  return `${dow} · ${num}`;
}

export default function Home() {
  const router = useRouter();
  const [dia, setDia] = useState(todayInSP(new Date()));
  const [slots, setSlots] = useState<SlotState[]>([]);
  const [preco, setPreco] = useState(5000);
  const [loading, setLoading] = useState(true);
  const [selecionadas, setSelecionadas] = useState<number[]>([]);

  useEffect(() => {
    setLoading(true);
    setSelecionadas([]); // trocar de dia limpa a seleção
    fetch(`/api/disponibilidade?data=${dia}`)
      .then((r) => r.json())
      .then((j) => { setSlots(j.slots ?? []); setPreco(j.preco ?? 5000); })
      .finally(() => setLoading(false));
  }, [dia]);

  const toggle = (h: number) =>
    setSelecionadas((prev) => (prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h]));

  const reservar = () => {
    const horas = [...selecionadas].sort((a, b) => a - b).join(",");
    router.push(`/reservar/${dia}?horas=${horas}`);
  };

  const livres = slots.filter((s) => s.livre).length;

  return (
    <main className="mx-auto max-w-md pb-40">
      <SignHeader />
      <DayPicker value={dia} onChange={setDia} />

      <div className="mt-6 mb-3 flex items-center justify-between px-4">
        <h2 className="font-display text-xl capitalize tracking-wide text-cream">{rotuloDia(dia)}</h2>
        <div className="led-panel flex items-center gap-2 px-2.5 py-1">
          <span className="led text-sm nums">{String(livres).padStart(2, "0")}</span>
          <span className="text-[0.55rem] uppercase tracking-widest text-cream-dim">livres</span>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 px-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-lg bg-madeira" />
          ))}
        </div>
      ) : (
        <SlotGrid slots={slots} preco={preco} selecionadas={selecionadas} onToggle={toggle} />
      )}

      <p className="mt-6 px-4 text-center text-[0.7rem] text-cream-dim">
        Quadra coberta · {formatBRL(preco)} a hora · pague por Pix
      </p>

      <SummaryBar horas={selecionadas} preco={preco} onReservar={reservar} />
      <BottomNav />
    </main>
  );
}
```

- [ ] **Step 2: Build**

Run: `npm run build`
Expected: success (SlotGrid/SummaryBar now consistent with home).

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx
git commit -m "feat: home multi-hour selection with summary bar"
```

---

## Task 8: Group details + payment page

**Files:**
- Create: `app/reservar/[data]/page.tsx`
- Modify: `app/reservar/[data]/[hora]/page.tsx` (redirect the 1-hour path into the group page)

**Interfaces:**
- Consumes: `SignHeader`, `PixPanel`, `formatBRL`, `formatFaixaHoras`/`somaCentavos` (`@/lib/horas`); `POST /api/reservas` (`{data, horas}` → `{grupoId}`), `POST /api/pagamento` (`{grupoId}`).
- Produces: the group booking screen — reads `?horas=19,20,21`, shows the range/list + total, form, creates the group + one Pix, then `PixPanel` polling to confirmation.

- [ ] **Step 1: Write `app/reservar/[data]/page.tsx`**

```tsx
"use client";
import { use, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { PixPanel } from "@/components/PixPanel";
import { formatBRL } from "@/lib/money";
import { formatFaixaHoras, somaCentavos } from "@/lib/horas";

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(dt);
  return `${dow}, ${num}`;
}

const campoCls =
  "mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream placeholder:text-cream-dim/60 focus:border-amber";

export default function ReservarGrupo({ params }: { params: Promise<{ data: string }> }) {
  const { data } = use(params);
  const sp = useSearchParams();
  const horas = (sp.get("horas") ?? "")
    .split(",").map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
  const router = useRouter();

  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tipoJogo, setTipoJogo] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [grupoId, setGrupoId] = useState<string | null>(null);
  const [charge, setCharge] = useState<any>(null);

  const total = somaCentavos(horas, 5000);

  if (horas.length === 0) {
    return (
      <main className="mx-auto max-w-md px-4 pb-24">
        <SignHeader subtitulo="Sua reserva" />
        <p className="text-center text-cream-dim">Nenhum horário selecionado.</p>
      </main>
    );
  }

  async function reservar() {
    setErro(""); setLoading(true);
    try {
      const res = await fetch("/api/reservas", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ data, horas, nome, telefone, tipoJogo }),
      });
      const j = await res.json();
      if (!res.ok) {
        setErro(j.error === "slot_ocupado"
          ? "Um dos horários acabou de ser reservado. Volte e ajuste a seleção."
          : "Confira os dados e tente de novo.");
        return;
      }
      setGrupoId(j.grupoId);
      const pg = await fetch("/api/pagamento", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ grupoId: j.grupoId }),
      }).then((x) => x.json());
      setCharge(pg);
      localStorage.setItem(`reserva:${j.grupoId}`, JSON.stringify({ data, horas, telefone }));
    } catch {
      setErro("Sem conexão. Tente novamente.");
    } finally { setLoading(false); }
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-24">
      <SignHeader subtitulo="Sua reserva" />

      <div className="enamel--free bolt relative rounded-xl p-4 pt-5">
        <span className="b3" aria-hidden />
        <span className="b4" aria-hidden />
        <p className="font-display nums text-3xl leading-none text-cream">{formatFaixaHoras(horas)}</p>
        <p className="mt-1 capitalize text-cream-dim">
          {rotuloData(data)} · {horas.length}h · Quadra coberta
        </p>
        <p className="mt-2 font-display text-2xl text-amber nums">{formatBRL(total)}</p>
      </div>

      {!charge ? (
        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-cream-dim">Nome
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" className={campoCls} />
          </label>
          <label className="block text-sm font-medium text-cream-dim">WhatsApp
            <input value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="numeric"
              autoComplete="tel" placeholder="(47) 9xxxx-xxxx" className={`${campoCls} nums`} />
          </label>
          <label className="block text-sm font-medium text-cream-dim">Tipo de jogo (opcional)
            <select value={tipoJogo} onChange={(e) => setTipoJogo(e.target.value)} className={campoCls}>
              <option value="">—</option>
              <option value="futebol">Futebol</option>
              <option value="volei">Vôlei</option>
              <option value="outro">Outro</option>
            </select>
          </label>
          {erro && <p className="rounded-lg border border-croceta bg-croceta/15 p-2 text-sm text-cream" role="alert">{erro}</p>}
          <button onClick={reservar} disabled={loading}
            className="brass w-full rounded-xl px-4 py-3.5 font-display text-2xl tracking-wide disabled:opacity-60">
            {loading ? "Gerando Pix…" : "Pagar com Pix"}
          </button>
        </div>
      ) : (
        <div className="mt-5">
          <PixPanel reservaId={grupoId!} charge={charge}
            onConfirmado={() => router.push(`/reservar/${data}/ok?horas=${horas.join(",")}`)} />
        </div>
      )}
    </main>
  );
}
```

Note: `PixPanel` polls `/api/reservas/${reservaId}` — pass `grupoId` here and make the status route accept a group id (Task 9), OR pass one row id. To keep it simple, the confirmation page reads from localStorage; PixPanel's demo-confirm posts `{ reservaId: grupoId }` which the demo-confirm route treats as a group via `confirmarReservaPorPagamento({ grupoId })` (Task 9 wires this).

- [ ] **Step 2: Redirect the 1-hour path** — replace `app/reservar/[data]/[hora]/page.tsx` body with a client redirect that forwards into the group page:

```tsx
"use client";
import { use, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ReservarUmaHora({ params }: { params: Promise<{ data: string; hora: string }> }) {
  const { data, hora } = use(params);
  const router = useRouter();
  useEffect(() => {
    router.replace(`/reservar/${data}?horas=${hora}`);
  }, [data, hora, router]);
  return null;
}
```

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: success; routes `/reservar/[data]` and `/reservar/[data]/[hora]` both present.

- [ ] **Step 4: Commit**

```bash
git add "app/reservar/[data]/page.tsx" "app/reservar/[data]/[hora]/page.tsx"
git commit -m "feat: group booking details + payment page"
```

---

## Task 9: Group status polling + demo-confirm + confirmation page

**Files:**
- Modify: `app/api/reservas/[id]/route.ts` (accept a group id: look up by `grupo_id` OR row `id`)
- Modify: `app/api/pagamento/demo-confirmar/route.ts` (confirm by group)
- Create: `app/reservar/[data]/ok/page.tsx` (group confirmation)

**Interfaces:**
- Consumes: `supabaseAdmin`, `isDemoMode`, `confirmarReservaPorPagamento` (now group-aware), `formatFaixaHoras`.
- Produces: status route returns `{ status }` for a group or single id; demo-confirm confirms the group; confirmation page shows the range/list.

- [ ] **Step 1: Update `app/api/reservas/[id]/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = supabaseAdmin();
  // Try group first, then single row.
  const { data: grupo } = await db.from("reservas").select("status").eq("grupo_id", id).limit(1).maybeSingle();
  const row = grupo ?? (await db.from("reservas").select("status").eq("id", id).maybeSingle()).data;
  if (!row) return NextResponse.json({ error: "não encontrada" }, { status: 404 });
  return NextResponse.json({ status: row.status });
}
```

- [ ] **Step 2: Update `app/api/pagamento/demo-confirmar/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { isDemoMode } from "@/lib/payments";
import { confirmarReservaPorPagamento } from "@/lib/reservations";

export async function POST(req: NextRequest) {
  if (!isDemoMode()) return NextResponse.json({ error: "não encontrado" }, { status: 404 });
  const { reservaId } = await req.json().catch(() => ({}));
  if (!reservaId) return NextResponse.json({ error: "reservaId ausente" }, { status: 400 });
  // reservaId here is actually the grupoId passed by PixPanel.
  await confirmarReservaPorPagamento({ grupoId: reservaId });
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: Create `app/reservar/[data]/ok/page.tsx`**

```tsx
"use client";
import { use } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";
import { formatFaixaHoras, somaCentavos } from "@/lib/horas";
import { formatBRL } from "@/lib/money";

const WHATS = process.env.NEXT_PUBLIC_WHATSAPP ?? "5547884453086";

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(dt);
  return `${dow}, ${num}`;
}

export default function OkGrupo({ params }: { params: Promise<{ data: string }> }) {
  const { data } = use(params);
  const sp = useSearchParams();
  const horas = (sp.get("horas") ?? "").split(",").map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
  const total = somaCentavos(horas, 5000);
  const msg = encodeURIComponent(`Olá! Confirmei minha reserva da quadra para ${rotuloData(data)} — ${formatFaixaHoras(horas)}.`);

  return (
    <main className="mx-auto max-w-md px-4 pb-28 text-center">
      <SignHeader subtitulo="Reserva confirmada" />
      <div className="enamel--free bolt relative rounded-xl p-6 pt-7">
        <span className="b3" aria-hidden /><span className="b4" aria-hidden />
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full border-2 border-musgo text-musgo">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <p className="font-display text-3xl tracking-wide text-cream">Tá reservado!</p>
        <p className="mt-1 font-display nums text-2xl text-amber">{formatFaixaHoras(horas)}</p>
        <p className="mt-1 capitalize text-cream-dim">{rotuloData(data)} · {horas.length}h · {formatBRL(total)}</p>
        <a href={`https://wa.me/${WHATS}?text=${msg}`} className="brass mt-6 block rounded-xl px-4 py-3 font-display text-xl tracking-wide">
          Abrir no WhatsApp
        </a>
        <Link href="/minhas-reservas" className="mt-3 block text-sm text-amber underline">Ver minhas reservas</Link>
      </div>
      <BottomNav />
    </main>
  );
}
```

- [ ] **Step 4: Build**

Run: `npx tsc --noEmit && npm run build`
Expected: success; `/reservar/[data]/ok` present.

- [ ] **Step 5: Commit**

```bash
git add "app/api/reservas/[id]/route.ts" "app/api/pagamento/demo-confirmar/route.ts" "app/reservar/[data]/ok/page.tsx"
git commit -m "feat: group status polling, demo-confirm and confirmation page"
```

---

## Task 10: Full gate + live demo verification

**Files:** none (verification).

- [ ] **Step 1: Full test suite**

Run: `npx vitest run`
Expected: all pass (money, phone, datetime, slots, availability, reservations incl. new group tests, horas).

- [ ] **Step 2: Production build**

Run: `npm run build`
Expected: success, all routes registered.

- [ ] **Step 3: Live demo flow (controller)**

Start dev server; on the home, select 3 hours of a free day → summary bar shows "3 horários · 3h · R$ 150,00" → Reservar → details shows "19:00–22:00 (3h) · R$ 150,00" → Pagar com Pix → demo QR → auto-confirm → confirmation shows the range. Verify in the DB that 3 rows share one `grupo_id` and one `pagamento_id` and are `confirmada`, and `clientes` got +1 reserva / +15000.

- [ ] **Step 4: Commit any fixups**

```bash
git add -A
git commit -m "test: verify multi-hour booking end to end"
```

---

## Self-Review

**Spec coverage:**
- Multi-select contiguous/non-contiguous → Task 6 (SlotGrid toggle), Task 7 (home set). ✓
- Fixed summary bar with total → Task 6 (SummaryBar). ✓
- One Pix for the total → Task 5. ✓
- Atomic group (all-or-nothing) → Task 2 (Postgres fn) + Task 3 (23505 map). ✓
- `grupo_id` column, shared `pagamento_id` → Task 2, 5. ✓
- No max hours → no limit imposed anywhere (validation only checks each hour valid). ✓
- Confirmed group = +1 locação, + summed value, once → Task 3 (`confirmarReservaPorPagamento` counts once with `total`). ✓
- 1-hour compatibility → Task 4 (`hora` back-compat), Task 8 (1h path redirects to group). ✓
- Race in the middle → Task 2 rollback + Task 8 error message. ✓
- 10-min hold expires the group together → same `expira_em` for all rows (Task 3/Task 2). ✓
- Demo mode for group total → Task 5 (`demo` flag) + Task 9 (group demo-confirm). ✓
- Confirmation lists/ranges hours → Task 9 (`formatFaixaHoras`). ✓

**Placeholder scan:** No TBD/TODO. Every code step has full code.

**Type consistency:** `criarReservaGrupo` returns `{grupoId}`; API returns `{grupoId}`; pagamento consumes `grupoId`; `confirmarReservaPorPagamento({grupoId})`; `formatFaixaHoras`/`somaCentavos`/`saoContiguas` consistent across tasks. `SlotGrid` props changed from `onPick` → `selecionadas`+`onToggle` consistently in Task 6 and Task 7. Centavos (5000/row) consistent.

**Gap note:** `minhas-reservas` currently stores `reserva:${id}` with `{data, hora}`; Task 8 now stores `{data, horas}`. The listing page (`app/minhas-reservas/page.tsx`) reads `v.hora` — it should also handle `v.horas`. This is a small display gap; folded into Task 8's localStorage write (store both `horas` and, for back-compat display, keep the page tolerant). Add to Task 8: the minhas-reservas page should render `formatFaixaHoras(v.horas)` when present, else `v.hora`. (Implementer: update `app/minhas-reservas/page.tsx` accordingly in Task 8, staging it in that commit.)
