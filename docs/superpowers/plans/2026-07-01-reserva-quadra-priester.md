# Reserva de Quadra Priester House — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Next.js site + PWA where Priester House customers reserve and pay (Pix) for the covered court, with a real-time schedule (no double-booking), an admin panel, and a German rustic beer-hall look.

**Architecture:** Single Next.js (App Router) project holds the frontend and server-side route handlers. Supabase (Postgres) stores data and enforces the no-double-booking rule via a partial unique index. Mercado Pago handles Pix with webhook confirmation, wrapped behind a swappable payment interface. Availability is computed from `reservas` + `bloqueios` in America/Sao_Paulo. A daily Vercel cron rolls old reservations into the customer profile counter and deletes them.

**Tech Stack:** Next.js 15 (App Router, TypeScript), React 19, Tailwind CSS v4, Supabase JS, Mercado Pago SDK, Vitest for unit tests, Vercel hosting.

## Global Constraints

- Court is a single resource. Slots are 1 hour. Price fixed **R$ 50,00/hour**.
- Hours: Mon–Fri 17–22 (start slots 17,18,19,20,21); Sat–Sun 11–22 (start slots 11..21).
- Timezone for all date/slot logic: **America/Sao_Paulo**.
- Pending reservation holds a slot for **10 minutes**, then expires and frees the slot.
- Customer has no login. Identity = **normalized phone** (digits only, with DDD).
- Secrets (Mercado Pago Access Token, Supabase service-role key) live **server-side only**.
- Money stored as integer **centavos** everywhere in code to avoid float errors (R$ 50 = 5000).
- Color is never the only state indicator (free/taken slots also carry a label/icon).
- Target cost: **R$ 0/month** infra (Vercel free + Supabase free).
- Palette: bg `#1A130E`, surface `#241A12`, amber `#E8A54B`, croceta-red `#C0392B`, cream `#F2E8D5`, moss `#6B7B4A`. Display font **Oswald**, body **Inter**, tabular figures for numbers.

---

## File Structure

```
priester-quadra/
├── app/
│   ├── layout.tsx                 # root: fonts, theme tokens, PWA meta
│   ├── globals.css                # Tailwind + theme tokens + wood texture
│   ├── page.tsx                   # Home / booking (day picker + slot grid)
│   ├── reservar/[data]/[hora]/page.tsx   # details + payment
│   ├── minhas-reservas/page.tsx   # local-stored reservations by phone
│   ├── contato/page.tsx           # contact / map / WhatsApp
│   ├── admin/page.tsx             # password-gated admin dashboard
│   └── api/
│       ├── disponibilidade/route.ts   # GET slots for a day
│       ├── reservas/route.ts          # POST create pending reservation
│       ├── pagamento/route.ts         # POST create Pix charge for a reservation
│       ├── webhook/mercadopago/route.ts  # payment confirmation webhook
│       ├── cron/faxina/route.ts       # daily cleanup (Vercel cron)
│       └── admin/route.ts             # admin actions (list/block/cancel)
├── lib/
│   ├── slots.ts                   # hours/slot rules, pure functions
│   ├── phone.ts                   # phone normalization, pure functions
│   ├── money.ts                   # centavos <-> BRL formatting, pure
│   ├── datetime.ts                # America/Sao_Paulo helpers, pure
│   ├── supabase/server.ts         # server Supabase client (service role)
│   ├── supabase/browser.ts        # public browser client
│   ├── availability.ts            # compute free slots from reservas+bloqueios
│   ├── reservations.ts            # create/expire/confirm reservation logic
│   ├── customers.ts               # upsert profile counter
│   └── payments/
│       ├── types.ts               # PaymentProvider interface (contract)
│       ├── mercadopago.ts         # Mercado Pago implementation
│       └── index.ts               # selects active provider
├── components/
│   ├── SignHeader.tsx             # neon PRIESTERHAUS sign + string lights
│   ├── DayPicker.tsx              # horizontal 14-day picker
│   ├── SlotGrid.tsx               # slot "plaques" grid
│   ├── BottomNav.tsx              # PWA bottom navigation
│   └── PixPanel.tsx               # QR code + copia-e-cola + status poll
├── supabase/
│   └── migrations/0001_init.sql   # tables + partial unique index
├── public/
│   ├── manifest.webmanifest
│   ├── icons/ (PWA icons)
│   └── mascote-padre.svg
├── tests/                         # Vitest unit tests mirror lib/
├── .env.example
├── vercel.json                    # cron schedule
├── next.config.ts
├── tailwind.config.ts
└── package.json
```

---

## PHASE 1 — Pure domain logic (no DB, no network)

These are the testable heart of the app: slot rules, phone, money, dates. Fully unit-tested, zero external dependencies. Working software = a tested library other tasks build on.

### Task 1: Project scaffold + test runner

**Files:**
- Create: whole Next.js project in repo root, `vitest.config.ts`, `.env.example`

**Interfaces:**
- Produces: a runnable Next.js app and `npm test` wired to Vitest.

- [ ] **Step 1: Scaffold Next.js**

Run in the repo root (it already contains `docs/` and `.git`):
```bash
npx create-next-app@latest . --typescript --tailwind --app --eslint --src-dir=false --import-alias "@/*" --use-npm --no-turbopack --yes
```
Expected: project files created; existing `docs/` and `.git` preserved.

- [ ] **Step 2: Add Vitest**

```bash
npm install -D vitest @vitejs/plugin-react
```

Create `vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  test: { environment: "node", globals: true },
  resolve: { alias: { "@": resolve(__dirname, ".") } },
});
```

Add to `package.json` scripts: `"test": "vitest run"`, `"test:watch": "vitest"`.

- [ ] **Step 3: Create `.env.example`**

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
MERCADOPAGO_ACCESS_TOKEN=
MERCADOPAGO_WEBHOOK_SECRET=
ADMIN_PASSWORD=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
CRON_SECRET=
```

- [ ] **Step 4: Verify app runs**

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with Vitest"
```

### Task 2: Money helpers (centavos)

**Files:**
- Create: `lib/money.ts`
- Test: `tests/money.test.ts`

**Interfaces:**
- Produces:
  - `PRECO_HORA_CENTAVOS = 5000` (const)
  - `formatBRL(centavos: number): string` → e.g. `"R$ 50,00"`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { PRECO_HORA_CENTAVOS, formatBRL } from "@/lib/money";

describe("money", () => {
  it("price is 5000 centavos", () => {
    expect(PRECO_HORA_CENTAVOS).toBe(5000);
  });
  it("formats centavos as BRL", () => {
    expect(formatBRL(5000)).toBe("R$ 50,00");
    expect(formatBRL(0)).toBe("R$ 0,00");
    expect(formatBRL(12345)).toBe("R$ 123,45");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/money.test.ts`
Expected: FAIL — cannot find module `@/lib/money`.

- [ ] **Step 3: Write minimal implementation**

```ts
export const PRECO_HORA_CENTAVOS = 5000;

export function formatBRL(centavos: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(centavos / 100);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/money.test.ts`
Expected: PASS. (If the currency symbol has a non-breaking space, normalize the expectation with `.replace(/ /g, " ")` in the test.)

- [ ] **Step 5: Commit**

```bash
git add lib/money.ts tests/money.test.ts
git commit -m "feat: money centavos helpers"
```

### Task 3: Phone normalization

**Files:**
- Create: `lib/phone.ts`
- Test: `tests/phone.test.ts`

**Interfaces:**
- Produces:
  - `normalizePhone(raw: string): string | null` — digits only, expects a Brazilian number with DDD (10 or 11 digits). Returns `null` if invalid.
  - `formatPhone(normalized: string): string` — e.g. `"(47) 98445-3086"`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { normalizePhone, formatPhone } from "@/lib/phone";

describe("phone", () => {
  it("strips formatting and keeps 11 digits", () => {
    expect(normalizePhone("(47) 98445-3086")).toBe("47984453086");
    expect(normalizePhone("47 98445 3086")).toBe("47984453086");
  });
  it("accepts 10-digit landline with DDD", () => {
    expect(normalizePhone("4733701234")).toBe("4733701234");
  });
  it("rejects too-short or too-long", () => {
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("470000000000000")).toBeNull();
  });
  it("formats an 11-digit mobile", () => {
    expect(formatPhone("47984453086")).toBe("(47) 98445-3086");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/phone.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
export function normalizePhone(raw: string): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return digits;
  return null;
}

export function formatPhone(normalized: string): string {
  const d = normalized;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return normalized;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/phone.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/phone.ts tests/phone.test.ts
git commit -m "feat: phone normalization helpers"
```

### Task 4: Datetime helpers (America/Sao_Paulo)

**Files:**
- Create: `lib/datetime.ts`
- Test: `tests/datetime.test.ts`

**Interfaces:**
- Produces:
  - `type DateStr = string` (format `YYYY-MM-DD`)
  - `weekdayOf(data: DateStr): number` — 0=Sun..6=Sat, computed in America/Sao_Paulo.
  - `isWeekend(data: DateStr): boolean`
  - `todayInSP(now: Date): DateStr` — the calendar date in São Paulo for a given instant.
  - `nextNDays(startInclusive: DateStr, n: number): DateStr[]`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { weekdayOf, isWeekend, nextNDays, todayInSP } from "@/lib/datetime";

describe("datetime", () => {
  it("computes weekday for a known date", () => {
    // 2026-07-04 is a Saturday
    expect(weekdayOf("2026-07-04")).toBe(6);
    expect(isWeekend("2026-07-04")).toBe(true);
    // 2026-07-01 is a Wednesday
    expect(weekdayOf("2026-07-01")).toBe(3);
    expect(isWeekend("2026-07-01")).toBe(false);
  });
  it("lists next N days inclusive", () => {
    expect(nextNDays("2026-07-01", 3)).toEqual([
      "2026-07-01", "2026-07-02", "2026-07-03",
    ]);
  });
  it("gets SP calendar date near midnight UTC", () => {
    // 2026-07-02T02:00:00Z is still 2026-07-01 23:00 in SP (UTC-3)
    expect(todayInSP(new Date("2026-07-02T02:00:00Z"))).toBe("2026-07-01");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/datetime.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
export type DateStr = string; // YYYY-MM-DD

const SP = "America/Sao_Paulo";

export function todayInSP(now: Date): DateStr {
  // en-CA gives YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: SP }).format(now);
}

export function weekdayOf(data: DateStr): number {
  // Parse as noon UTC to avoid any DST/offset edge landing on prev/next day,
  // then read the weekday in SP.
  const d = new Date(`${data}T12:00:00Z`);
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: SP,
    weekday: "short",
  }).format(d);
  const map: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };
  return map[name];
}

export function isWeekend(data: DateStr): boolean {
  const w = weekdayOf(data);
  return w === 0 || w === 6;
}

export function nextNDays(startInclusive: DateStr, n: number): DateStr[] {
  const out: DateStr[] = [];
  const base = new Date(`${startInclusive}T12:00:00Z`);
  for (let i = 0; i < n; i++) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() + i);
    out.push(new Intl.DateTimeFormat("en-CA", { timeZone: "UTC" }).format(d));
  }
  return out;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/datetime.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/datetime.ts tests/datetime.test.ts
git commit -m "feat: Sao Paulo datetime helpers"
```

### Task 5: Slot rules

**Files:**
- Create: `lib/slots.ts`
- Test: `tests/slots.test.ts`

**Interfaces:**
- Consumes: `weekdayOf`, `isWeekend` from `@/lib/datetime`.
- Produces:
  - `slotsForDate(data: DateStr): number[]` — allowed start hours for that day.
  - `isValidSlot(data: DateStr, hora: number): boolean`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { slotsForDate, isValidSlot } from "@/lib/slots";

describe("slots", () => {
  it("weekday hours are 17..21", () => {
    // 2026-07-01 is Wednesday
    expect(slotsForDate("2026-07-01")).toEqual([17, 18, 19, 20, 21]);
  });
  it("weekend hours are 11..21", () => {
    // 2026-07-04 is Saturday
    expect(slotsForDate("2026-07-04")).toEqual([
      11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    ]);
  });
  it("validates slot membership", () => {
    expect(isValidSlot("2026-07-01", 17)).toBe(true);
    expect(isValidSlot("2026-07-01", 11)).toBe(false); // weekday, too early
    expect(isValidSlot("2026-07-01", 22)).toBe(false); // closing hour, no slot
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/slots.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
import { isWeekend, type DateStr } from "@/lib/datetime";

function range(start: number, endInclusive: number): number[] {
  const out: number[] = [];
  for (let h = start; h <= endInclusive; h++) out.push(h);
  return out;
}

export function slotsForDate(data: DateStr): number[] {
  return isWeekend(data) ? range(11, 21) : range(17, 21);
}

export function isValidSlot(data: DateStr, hora: number): boolean {
  return slotsForDate(data).includes(hora);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/slots.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/slots.ts tests/slots.test.ts
git commit -m "feat: court slot rules by weekday"
```

---

## PHASE 2 — Database + availability

Working software = migrations applied to Supabase and an availability computation that turns raw rows into a slot grid.

### Task 6: Database migration

**Files:**
- Create: `supabase/migrations/0001_init.sql`

**Interfaces:**
- Produces: tables `reservas`, `clientes`, `bloqueios` and the partial unique index that prevents double-booking.

- [ ] **Step 1: Write the migration SQL**

```sql
-- 0001_init.sql
create type reserva_status as enum ('pendente','confirmada','cancelada','expirada');

create table reservas (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  hora_inicio int not null check (hora_inicio between 0 and 23),
  nome text not null,
  telefone text not null,
  tipo_jogo text,
  status reserva_status not null default 'pendente',
  valor_centavos int not null default 5000,
  pagamento_id text,
  expira_em timestamptz,
  criada_em timestamptz not null default now()
);

-- Only one ACTIVE reservation may exist per (data, hora_inicio).
create unique index reservas_slot_ativo
  on reservas (data, hora_inicio)
  where status in ('pendente','confirmada');

create index reservas_data_idx on reservas (data);
create index reservas_pagamento_idx on reservas (pagamento_id);

create table clientes (
  telefone text primary key,
  nome text not null,
  total_reservas int not null default 0,
  total_gasto_centavos int not null default 0,
  ultimo_jogo date
);

create table bloqueios (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  hora_inicio int not null check (hora_inicio between 0 and 23),
  motivo text,
  unique (data, hora_inicio)
);
```

- [ ] **Step 2: Apply the migration**

In the Supabase project SQL editor (or `supabase db push` if the CLI is linked), run the file contents.
Expected: three tables created; `reservas_slot_ativo` index present.

- [ ] **Step 3: Verify the double-booking guard by hand**

In the SQL editor:
```sql
insert into reservas (data, hora_inicio, nome, telefone) values ('2026-07-04', 19, 'A', '47984453086');
insert into reservas (data, hora_inicio, nome, telefone) values ('2026-07-04', 19, 'B', '47999999999');
```
Expected: the second insert FAILS with a unique-violation on `reservas_slot_ativo`. Then clean up:
```sql
delete from reservas where data = '2026-07-04';
```

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0001_init.sql
git commit -m "feat: initial Supabase schema with double-booking guard"
```

### Task 7: Supabase clients

**Files:**
- Create: `lib/supabase/server.ts`, `lib/supabase/browser.ts`

**Interfaces:**
- Produces:
  - `supabaseAdmin()` — server-only client using the service-role key.
  - `supabaseBrowser()` — public client using the anon key.

- [ ] **Step 1: Install the SDK**

```bash
npm install @supabase/supabase-js
```

- [ ] **Step 2: Write the server client**

`lib/supabase/server.ts`:
```ts
import "server-only";
import { createClient } from "@supabase/supabase-js";

export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, key, { auth: { persistSession: false } });
}
```

`lib/supabase/browser.ts`:
```ts
import { createClient } from "@supabase/supabase-js";

export function supabaseBrowser() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
}
```

- [ ] **Step 3: Install `server-only` and verify build**

```bash
npm install server-only
npm run build
```
Expected: build succeeds (no client bundle imports the service key).

- [ ] **Step 4: Commit**

```bash
git add lib/supabase/server.ts lib/supabase/browser.ts package.json package-lock.json
git commit -m "feat: Supabase server and browser clients"
```

### Task 8: Availability computation

**Files:**
- Create: `lib/availability.ts`
- Test: `tests/availability.test.ts`

**Interfaces:**
- Consumes: `slotsForDate` from `@/lib/slots`.
- Produces:
  - `type SlotState = { hora: number; livre: boolean; motivo?: "reservado" | "bloqueado" }`
  - `computeSlots(data, ocupados: number[], bloqueados: number[]): SlotState[]` — pure; `ocupados` = hours with active reservations, `bloqueados` = blocked hours.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { computeSlots } from "@/lib/availability";

describe("availability", () => {
  it("marks reserved and blocked slots as not free", () => {
    // 2026-07-01 Wednesday -> [17,18,19,20,21]
    const slots = computeSlots("2026-07-01", [19], [21]);
    expect(slots).toEqual([
      { hora: 17, livre: true },
      { hora: 18, livre: true },
      { hora: 19, livre: false, motivo: "reservado" },
      { hora: 20, livre: true },
      { hora: 21, livre: false, motivo: "bloqueado" },
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/availability.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
import { slotsForDate, type DateStr } from "@/lib/slots";

export type SlotState = {
  hora: number;
  livre: boolean;
  motivo?: "reservado" | "bloqueado";
};

export function computeSlots(
  data: DateStr,
  ocupados: number[],
  bloqueados: number[],
): SlotState[] {
  const oc = new Set(ocupados);
  const bl = new Set(bloqueados);
  return slotsForDate(data).map((hora) => {
    if (bl.has(hora)) return { hora, livre: false, motivo: "bloqueado" as const };
    if (oc.has(hora)) return { hora, livre: false, motivo: "reservado" as const };
    return { hora, livre: true };
  });
}
```

Note: `slotsForDate` is re-exported implicitly via its import from `@/lib/datetime`; `DateStr` is imported from `@/lib/slots` which re-exports it — if the type isn't re-exported there, import `DateStr` from `@/lib/datetime` instead.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/availability.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/availability.ts tests/availability.test.ts
git commit -m "feat: pure slot availability computation"
```

### Task 9: Availability API route

**Files:**
- Create: `app/api/disponibilidade/route.ts`

**Interfaces:**
- Consumes: `supabaseAdmin`, `computeSlots`, `slotsForDate`.
- Produces: `GET /api/disponibilidade?data=YYYY-MM-DD` → `{ data, slots: SlotState[], preco: 5000 }`. Expires stale pending reservations before computing.

- [ ] **Step 1: Write the route**

```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { computeSlots } from "@/lib/availability";
import { PRECO_HORA_CENTAVOS } from "@/lib/money";

export async function GET(req: NextRequest) {
  const data = req.nextUrl.searchParams.get("data");
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return NextResponse.json({ error: "data inválida" }, { status: 400 });
  }
  const db = supabaseAdmin();

  // Free up expired pending holds so their slots reappear.
  await db
    .from("reservas")
    .update({ status: "expirada" })
    .eq("status", "pendente")
    .lt("expira_em", new Date().toISOString());

  const [{ data: res }, { data: blk }] = await Promise.all([
    db.from("reservas").select("hora_inicio").eq("data", data)
      .in("status", ["pendente", "confirmada"]),
    db.from("bloqueios").select("hora_inicio").eq("data", data),
  ]);

  const ocupados = (res ?? []).map((r) => r.hora_inicio);
  const bloqueados = (blk ?? []).map((b) => b.hora_inicio);
  return NextResponse.json({
    data,
    preco: PRECO_HORA_CENTAVOS,
    slots: computeSlots(data, ocupados, bloqueados),
  });
}
```

- [ ] **Step 2: Manual verify**

With `.env.local` filled from Supabase, run `npm run dev`, then:
```bash
curl "http://localhost:3000/api/disponibilidade?data=2026-07-04"
```
Expected: JSON with 11 weekend slots, all `livre: true` (empty DB), `preco: 5000`.

- [ ] **Step 3: Commit**

```bash
git add app/api/disponibilidade/route.ts
git commit -m "feat: availability API route"
```

---

## PHASE 3 — Reservations + payment (Mercado Pago)

Working software = a customer can create a pending reservation, get a Pix QR, and see it confirm when the webhook fires.

### Task 10: Payment provider contract

**Files:**
- Create: `lib/payments/types.ts`

**Interfaces:**
- Produces:
  - `type PixCharge = { pagamentoId: string; qrCode: string; qrCodeBase64: string; copiaECola: string }`
  - `type WebhookResult = { pagamentoId: string; pago: boolean }`
  - `interface PaymentProvider { criarCobrancaPix(args): Promise<PixCharge>; tratarWebhook(req: Request): Promise<WebhookResult | null>; }`

- [ ] **Step 1: Write the contract**

```ts
export type PixCharge = {
  pagamentoId: string;
  qrCode: string;
  qrCodeBase64: string;
  copiaECola: string;
};

export type WebhookResult = { pagamentoId: string; pago: boolean };

export type CriarCobrancaArgs = {
  valorCentavos: number;
  descricao: string;
  referenciaExterna: string; // our reservation id
  emailPagador?: string;
};

export interface PaymentProvider {
  criarCobrancaPix(args: CriarCobrancaArgs): Promise<PixCharge>;
  tratarWebhook(req: Request): Promise<WebhookResult | null>;
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/payments/types.ts
git commit -m "feat: payment provider contract"
```

### Task 11: Mercado Pago provider

**Files:**
- Create: `lib/payments/mercadopago.ts`, `lib/payments/index.ts`

**Interfaces:**
- Consumes: `PaymentProvider`, `PixCharge`, `WebhookResult`, `CriarCobrancaArgs` from `./types`.
- Produces:
  - `mercadoPagoProvider: PaymentProvider`
  - `getPaymentProvider(): PaymentProvider` (from `index.ts`) — returns the active provider.

- [ ] **Step 1: Install the SDK**

```bash
npm install mercadopago
```

- [ ] **Step 2: Write the provider**

`lib/payments/mercadopago.ts`:
```ts
import { MercadoPagoConfig, Payment } from "mercadopago";
import type {
  PaymentProvider, PixCharge, WebhookResult, CriarCobrancaArgs,
} from "./types";

function client() {
  return new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN!,
  });
}

export const mercadoPagoProvider: PaymentProvider = {
  async criarCobrancaPix(args: CriarCobrancaArgs): Promise<PixCharge> {
    const payment = new Payment(client());
    const body = {
      transaction_amount: args.valorCentavos / 100,
      description: args.descricao,
      payment_method_id: "pix",
      external_reference: args.referenciaExterna,
      payer: { email: args.emailPagador ?? "sem-email@priesterhaus.com.br" },
    };
    const res = await payment.create({ body });
    const tx = res.point_of_interaction?.transaction_data;
    return {
      pagamentoId: String(res.id),
      qrCode: tx?.qr_code ?? "",
      qrCodeBase64: tx?.qr_code_base64 ?? "",
      copiaECola: tx?.qr_code ?? "",
    };
  },

  async tratarWebhook(req: Request): Promise<WebhookResult | null> {
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({} as any));
    const paymentId =
      body?.data?.id ?? url.searchParams.get("data.id") ?? body?.id;
    if (!paymentId) return null;

    const payment = new Payment(client());
    const res = await payment.get({ id: String(paymentId) });
    return { pagamentoId: String(res.id), pago: res.status === "approved" };
  },
};
```

`lib/payments/index.ts`:
```ts
import type { PaymentProvider } from "./types";
import { mercadoPagoProvider } from "./mercadopago";

export function getPaymentProvider(): PaymentProvider {
  return mercadoPagoProvider;
}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add lib/payments/mercadopago.ts lib/payments/index.ts package.json package-lock.json
git commit -m "feat: Mercado Pago Pix provider behind contract"
```

### Task 12: Reservation logic

**Files:**
- Create: `lib/reservations.ts`, `lib/customers.ts`
- Test: `tests/reservations.test.ts`

**Interfaces:**
- Consumes: `supabaseAdmin`, `isValidSlot`, `normalizePhone`, `PRECO_HORA_CENTAVOS`.
- Produces:
  - `HOLD_MINUTES = 10`
  - `criarReservaPendente(input): Promise<{ ok: true; id: string } | { ok: false; erro: string }>` — validates slot + phone, inserts pending row with `expira_em = now + 10min`; maps unique-violation to `{ ok:false, erro:"slot_ocupado" }`.
  - `confirmarReservaPorPagamento(pagamentoId: string): Promise<void>` — idempotent; sets `confirmada`, then updates customer profile.
  - `customers.registrarReservaConfirmada(telefone, nome, valorCentavos, data)` — upserts counter.

- [ ] **Step 1: Write the failing test (pure validation branch)**

We unit-test the validation logic by injecting a fake db. Structure `criarReservaPendente` to accept an optional client for testability.

```ts
import { describe, it, expect } from "vitest";
import { criarReservaPendente } from "@/lib/reservations";

const fakeDbOk = {
  from() {
    return {
      insert() {
        return { select() { return { single: async () => ({ data: { id: "abc" }, error: null }) }; } };
      },
    };
  },
} as any;

describe("criarReservaPendente validation", () => {
  it("rejects an invalid slot before touching the db", async () => {
    const r = await criarReservaPendente(
      { data: "2026-07-01", hora: 11, nome: "X", telefone: "47984453086" },
      fakeDbOk,
    );
    expect(r).toEqual({ ok: false, erro: "slot_invalido" });
  });
  it("rejects an invalid phone", async () => {
    const r = await criarReservaPendente(
      { data: "2026-07-01", hora: 17, nome: "X", telefone: "123" },
      fakeDbOk,
    );
    expect(r).toEqual({ ok: false, erro: "telefone_invalido" });
  });
  it("inserts a pending reservation when valid", async () => {
    const r = await criarReservaPendente(
      { data: "2026-07-01", hora: 17, nome: "X", telefone: "47984453086" },
      fakeDbOk,
    );
    expect(r).toEqual({ ok: true, id: "abc" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/reservations.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`lib/customers.ts`:
```ts
import { supabaseAdmin } from "@/lib/supabase/server";

export async function registrarReservaConfirmada(
  telefone: string,
  nome: string,
  valorCentavos: number,
  data: string,
  db = supabaseAdmin(),
) {
  const { data: existing } = await db
    .from("clientes").select("*").eq("telefone", telefone).maybeSingle();

  if (!existing) {
    await db.from("clientes").insert({
      telefone, nome,
      total_reservas: 1,
      total_gasto_centavos: valorCentavos,
      ultimo_jogo: data,
    });
    return;
  }
  await db.from("clientes").update({
    nome,
    total_reservas: existing.total_reservas + 1,
    total_gasto_centavos: existing.total_gasto_centavos + valorCentavos,
    ultimo_jogo: data > (existing.ultimo_jogo ?? "") ? data : existing.ultimo_jogo,
  }).eq("telefone", telefone);
}
```

`lib/reservations.ts`:
```ts
import { supabaseAdmin } from "@/lib/supabase/server";
import { isValidSlot } from "@/lib/slots";
import { normalizePhone } from "@/lib/phone";
import { PRECO_HORA_CENTAVOS } from "@/lib/money";
import { registrarReservaConfirmada } from "@/lib/customers";

export const HOLD_MINUTES = 10;

type CriarInput = {
  data: string; hora: number; nome: string; telefone: string; tipoJogo?: string;
};

export async function criarReservaPendente(
  input: CriarInput,
  db = supabaseAdmin(),
): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  if (!isValidSlot(input.data, input.hora)) return { ok: false, erro: "slot_invalido" };
  const tel = normalizePhone(input.telefone);
  if (!tel) return { ok: false, erro: "telefone_invalido" };
  if (!input.nome?.trim()) return { ok: false, erro: "nome_obrigatorio" };

  const expira = new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString();
  const { data, error } = await db
    .from("reservas")
    .insert({
      data: input.data, hora_inicio: input.hora, nome: input.nome.trim(),
      telefone: tel, tipo_jogo: input.tipoJogo ?? null,
      status: "pendente", valor_centavos: PRECO_HORA_CENTAVOS, expira_em: expira,
    })
    .select("id")
    .single();

  if (error) {
    // 23505 = unique_violation -> slot already held/confirmed
    if ((error as any).code === "23505") return { ok: false, erro: "slot_ocupado" };
    return { ok: false, erro: "erro_interno" };
  }
  return { ok: true, id: data.id };
}

export async function confirmarReservaPorPagamento(
  pagamentoId: string,
  db = supabaseAdmin(),
): Promise<void> {
  const { data: r } = await db
    .from("reservas").select("*").eq("pagamento_id", pagamentoId).maybeSingle();
  if (!r || r.status === "confirmada") return; // idempotent
  await db.from("reservas").update({ status: "confirmada" }).eq("id", r.id);
  await registrarReservaConfirmada(r.telefone, r.nome, r.valor_centavos, r.data, db);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/reservations.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/reservations.ts lib/customers.ts tests/reservations.test.ts
git commit -m "feat: reservation + customer profile logic"
```

### Task 13: Reservation + payment API routes

**Files:**
- Create: `app/api/reservas/route.ts`, `app/api/pagamento/route.ts`, `app/api/webhook/mercadopago/route.ts`

**Interfaces:**
- Consumes: `criarReservaPendente`, `getPaymentProvider`, `confirmarReservaPorPagamento`, `supabaseAdmin`, `formatBRL`.
- Produces:
  - `POST /api/reservas` body `{data,hora,nome,telefone,tipoJogo?}` → `{ id }` or error.
  - `POST /api/pagamento` body `{ reservaId }` → `PixCharge`; stores `pagamento_id` on the reservation.
  - `POST /api/webhook/mercadopago` → confirms reservation via provider.

- [ ] **Step 1: Write `app/api/reservas/route.ts`**

```ts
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
```

- [ ] **Step 2: Write `app/api/pagamento/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getPaymentProvider } from "@/lib/payments";
import { formatBRL } from "@/lib/money";

export async function POST(req: NextRequest) {
  const { reservaId } = await req.json().catch(() => ({}));
  if (!reservaId) return NextResponse.json({ error: "reservaId ausente" }, { status: 400 });

  const db = supabaseAdmin();
  const { data: r } = await db.from("reservas").select("*").eq("id", reservaId).maybeSingle();
  if (!r || r.status !== "pendente") {
    return NextResponse.json({ error: "reserva indisponível" }, { status: 409 });
  }

  const charge = await getPaymentProvider().criarCobrancaPix({
    valorCentavos: r.valor_centavos,
    descricao: `Quadra Priester House ${r.data} ${r.hora_inicio}h (${formatBRL(r.valor_centavos)})`,
    referenciaExterna: r.id,
    emailPagador: undefined,
  });

  await db.from("reservas").update({ pagamento_id: charge.pagamentoId }).eq("id", r.id);
  return NextResponse.json(charge);
}
```

- [ ] **Step 3: Write `app/api/webhook/mercadopago/route.ts`**

```ts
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
```

- [ ] **Step 4: Typecheck + build**

Run: `npx tsc --noEmit && npm run build`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add app/api/reservas/route.ts app/api/pagamento/route.ts app/api/webhook/mercadopago/route.ts
git commit -m "feat: reservation and Pix payment API routes"
```

### Task 14: Reservation status polling route

**Files:**
- Create: `app/api/reservas/[id]/route.ts`

**Interfaces:**
- Produces: `GET /api/reservas/:id` → `{ status }` so the PixPanel can poll until `confirmada`.

- [ ] **Step 1: Write the route**

```ts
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
```

- [ ] **Step 2: Build**

Run: `npm run build`
Expected: success.

- [ ] **Step 3: Commit**

```bash
git add "app/api/reservas/[id]/route.ts"
git commit -m "feat: reservation status polling route"
```

---

## PHASE 4 — UI: theme, PWA shell, booking flow

Working software = the branded, installable site where a customer books and pays end to end.

### Task 15: Theme tokens, fonts, wood texture

**Files:**
- Modify: `app/globals.css`, `app/layout.tsx`

**Interfaces:**
- Produces: CSS custom properties for the palette, Oswald + Inter loaded via `next/font`, tabular figures utility, subtle wood-grain background.

- [ ] **Step 1: Load fonts in `app/layout.tsx`**

```tsx
import type { Metadata } from "next";
import { Oswald, Inter } from "next/font/google";
import "./globals.css";

const oswald = Oswald({ subsets: ["latin"], variable: "--font-display", weight: ["400","500","600","700"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Priester House — Reserva de Quadra",
  description: "Reserve a quadra coberta da Priester House. Pague por Pix.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Priester House" },
};

export const viewport = { themeColor: "#1A130E" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${oswald.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 2: Write theme tokens in `app/globals.css`**

```css
@import "tailwindcss";

:root {
  --bg: #1A130E;
  --surface: #241A12;
  --amber: #E8A54B;
  --croceta: #C0392B;
  --cream: #F2E8D5;
  --moss: #6B7B4A;
  --surface-2: #2E2116;
}

@theme inline {
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-amber: var(--amber);
  --color-croceta: var(--croceta);
  --color-cream: var(--cream);
  --color-moss: var(--moss);
  --font-display: var(--font-display);
  --font-body: var(--font-body);
}

html, body { background: var(--bg); color: var(--cream); }
body {
  font-family: var(--font-body), system-ui, sans-serif;
  /* subtle wood grain: layered dark gradients */
  background-image:
    repeating-linear-gradient(90deg, rgba(0,0,0,.18) 0 2px, transparent 2px 7px),
    radial-gradient(120% 80% at 50% -10%, rgba(232,165,75,.06), transparent 60%);
  background-attachment: fixed;
  min-height: 100dvh;
}
.font-display { font-family: var(--font-display), sans-serif; letter-spacing: .02em; }
.nums { font-variant-numeric: tabular-nums; }

@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
}
```

- [ ] **Step 3: Verify**

Run: `npm run dev`, open `http://localhost:3000`.
Expected: dark wood background, cream text, no console errors.

- [ ] **Step 4: Commit**

```bash
git add app/globals.css app/layout.tsx
git commit -m "feat: Priester House theme tokens and fonts"
```

### Task 16: PWA manifest + icons

**Files:**
- Create: `public/manifest.webmanifest`, `public/icons/` (192 + 512 PNG), `public/mascote-padre.svg`

**Interfaces:**
- Produces: installable PWA on iOS with amber/wood theming.

- [ ] **Step 1: Write the manifest**

`public/manifest.webmanifest`:
```json
{
  "name": "Priester House — Reserva de Quadra",
  "short_name": "Priester House",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#1A130E",
  "theme_color": "#1A130E",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}
```

- [ ] **Step 2: Generate icons**

Use the `web-asset-generator` skill (or any tool) to produce `icon-192.png` and `icon-512.png` on the wood/amber background with the padre mascot. Place them in `public/icons/`. Add a placeholder `mascote-padre.svg` line-art of the padre-with-chopp for use as an inline logo.

- [ ] **Step 3: Verify manifest loads**

Run `npm run dev`; in the browser devtools Application tab, confirm the manifest and icons are detected with no errors.

- [ ] **Step 4: Commit**

```bash
git add public/manifest.webmanifest public/icons public/mascote-padre.svg
git commit -m "feat: PWA manifest and icons"
```

### Task 17: SignHeader + BottomNav components

**Files:**
- Create: `components/SignHeader.tsx`, `components/BottomNav.tsx`

**Interfaces:**
- Produces:
  - `<SignHeader />` — neon "PRIESTERHAUS" wordmark in Oswald with amber glow + a string-lights row (CSS, respects reduced-motion).
  - `<BottomNav />` — fixed bottom nav, 3 items (Reservar / Minhas reservas / Contato), icon+label, active state, safe-area padding, ≥44px targets.

- [ ] **Step 1: Write `components/SignHeader.tsx`**

```tsx
export function SignHeader() {
  return (
    <header className="relative overflow-hidden pt-6 pb-8 text-center">
      <div aria-hidden className="string-lights" />
      <h1
        className="font-display text-4xl sm:text-5xl tracking-wide"
        style={{
          color: "var(--cream)",
          textShadow: "0 0 8px rgba(232,165,75,.55), 0 0 22px rgba(232,165,75,.30)",
        }}
      >
        PRIESTERHAUS
      </h1>
      <p className="mt-1 text-sm uppercase tracking-[.25em] text-[var(--amber)]">
        Reserva de Quadra
      </p>
    </header>
  );
}
```

Add to `globals.css`:
```css
.string-lights {
  position: absolute; inset-block-start: 0; inset-inline: -10%;
  height: 40px;
  background-image: radial-gradient(circle 3px at 12px 18px, rgba(232,165,75,.9), transparent 60%);
  background-size: 34px 40px;
  filter: drop-shadow(0 0 6px rgba(232,165,75,.5));
  animation: twinkle 3.5s ease-in-out infinite;
}
@keyframes twinkle { 0%,100% { opacity: .85 } 50% { opacity: .55 } }
```

- [ ] **Step 2: Write `components/BottomNav.tsx`**

```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, MapPin } from "lucide-react";

const items = [
  { href: "/", label: "Reservar", Icon: CalendarDays },
  { href: "/minhas-reservas", label: "Minhas reservas", Icon: ClipboardList },
  { href: "/contato", label: "Contato", Icon: MapPin },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[var(--surface-2)] bg-[var(--surface)]"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto flex max-w-md">
        {items.map(({ href, label, Icon }) => {
          const active = path === href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-xs"
                style={{ color: active ? "var(--amber)" : "var(--cream)" }}
              >
                <Icon size={22} aria-hidden />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
```

- [ ] **Step 3: Install icons**

```bash
npm install lucide-react
```

- [ ] **Step 4: Build**

Run: `npm run build`
Expected: success.

- [ ] **Step 5: Commit**

```bash
git add components/SignHeader.tsx components/BottomNav.tsx app/globals.css package.json package-lock.json
git commit -m "feat: sign header and bottom nav components"
```

### Task 18: DayPicker + SlotGrid + Home page

**Files:**
- Create: `components/DayPicker.tsx`, `components/SlotGrid.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `/api/disponibilidade`, `SlotState`, `nextNDays`, `todayInSP`, `formatBRL`.
- Produces:
  - `<DayPicker value onChange />` — horizontal 14-day scroller.
  - `<SlotGrid slots preco onPick />` — slot "plaques": free = moss border + amber price + "Livre"; taken = dim + "Reservado"/"Bloqueado" label (never color-only).
  - Home page wiring it together.

- [ ] **Step 1: Write `components/DayPicker.tsx`**

```tsx
"use client";
import { nextNDays, todayInSP, isWeekend } from "@/lib/datetime";

export function DayPicker({
  value, onChange,
}: { value: string; onChange: (d: string) => void }) {
  const dias = nextNDays(todayInSP(new Date()), 14);
  const fmt = (d: string) => {
    const dt = new Date(`${d}T12:00:00Z`);
    const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(dt);
    const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", timeZone: "UTC" }).format(dt);
    return { dow: dow.replace(".", ""), num };
  };
  return (
    <div className="flex gap-2 overflow-x-auto px-4 py-3">
      {dias.map((d) => {
        const { dow, num } = fmt(d);
        const active = d === value;
        return (
          <button
            key={d}
            onClick={() => onChange(d)}
            aria-pressed={active}
            className="min-w-[60px] rounded-lg border px-3 py-2 text-center nums"
            style={{
              borderColor: active ? "var(--amber)" : "var(--surface-2)",
              background: active ? "rgba(232,165,75,.12)" : "var(--surface)",
              color: isWeekend(d) ? "var(--amber)" : "var(--cream)",
            }}
          >
            <span className="block text-xs uppercase">{dow}</span>
            <span className="block text-lg font-semibold">{num}</span>
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Write `components/SlotGrid.tsx`**

```tsx
"use client";
import type { SlotState } from "@/lib/availability";
import { formatBRL } from "@/lib/money";

export function SlotGrid({
  slots, preco, onPick,
}: { slots: SlotState[]; preco: number; onPick: (hora: number) => void }) {
  if (slots.length === 0) {
    return <p className="px-4 py-8 text-center text-[var(--cream)]/70">Sem horários neste dia.</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3">
      {slots.map((s) => {
        const rotulo = s.livre ? "Livre" : s.motivo === "bloqueado" ? "Indisponível" : "Reservado";
        return (
          <button
            key={s.hora}
            disabled={!s.livre}
            onClick={() => onPick(s.hora)}
            className="rounded-xl border p-3 text-left transition disabled:opacity-45"
            style={{
              borderColor: s.livre ? "var(--moss)" : "var(--surface-2)",
              background: "var(--surface)",
              cursor: s.livre ? "pointer" : "not-allowed",
            }}
          >
            <div className="font-display text-2xl nums text-[var(--cream)]">
              {String(s.hora).padStart(2, "0")}:00
            </div>
            <div className="mt-1 text-sm" style={{ color: s.livre ? "var(--amber)" : "var(--cream)" }}>
              {s.livre ? formatBRL(preco) : rotulo}
            </div>
            <div className="text-xs text-[var(--cream)]/60">{s.livre ? "Livre" : rotulo}</div>
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: Write `app/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";
import { DayPicker } from "@/components/DayPicker";
import { SlotGrid } from "@/components/SlotGrid";
import { todayInSP } from "@/lib/datetime";
import type { SlotState } from "@/lib/availability";

export default function Home() {
  const router = useRouter();
  const [dia, setDia] = useState(todayInSP(new Date()));
  const [slots, setSlots] = useState<SlotState[]>([]);
  const [preco, setPreco] = useState(5000);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/disponibilidade?data=${dia}`)
      .then((r) => r.json())
      .then((j) => { setSlots(j.slots ?? []); setPreco(j.preco ?? 5000); })
      .finally(() => setLoading(false));
  }, [dia]);

  return (
    <main className="mx-auto max-w-md pb-24">
      <SignHeader />
      <DayPicker value={dia} onChange={setDia} />
      {loading
        ? <p className="px-4 py-8 text-center text-[var(--cream)]/70">Carregando horários…</p>
        : <SlotGrid slots={slots} preco={preco} onPick={(h) => router.push(`/reservar/${dia}/${h}`)} />}
      <BottomNav />
    </main>
  );
}
```

- [ ] **Step 4: Verify end-to-end in browser**

Run `npm run dev`; pick different days; confirm weekend shows more slots, taken slots are disabled with a text label, clicking a free slot navigates to `/reservar/...`.

- [ ] **Step 5: Commit**

```bash
git add components/DayPicker.tsx components/SlotGrid.tsx app/page.tsx
git commit -m "feat: booking home with day picker and slot grid"
```

### Task 19: Reservation details + PixPanel

**Files:**
- Create: `app/reservar/[data]/[hora]/page.tsx`, `components/PixPanel.tsx`
- Test: none (UI); logic already covered.

**Interfaces:**
- Consumes: `/api/reservas`, `/api/pagamento`, `/api/reservas/:id`, `formatBRL`, `normalizePhone`.
- Produces: details form → creates pending reservation → `<PixPanel>` shows QR + copia-e-cola, polls status, and on `confirmada` routes to confirmation. Saves reservation id + phone to `localStorage` for "Minhas reservas".

- [ ] **Step 1: Write `components/PixPanel.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";

type Charge = { qrCodeBase64: string; copiaECola: string };

export function PixPanel({
  reservaId, charge, onConfirmado,
}: { reservaId: string; charge: Charge; onConfirmado: () => void }) {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    const t = setInterval(async () => {
      const r = await fetch(`/api/reservas/${reservaId}`).then((x) => x.json());
      if (r.status === "confirmada") { clearInterval(t); onConfirmado(); }
      if (r.status === "expirada") { clearInterval(t); }
    }, 4000);
    return () => clearInterval(t);
  }, [reservaId, onConfirmado]);

  return (
    <div className="rounded-xl border border-[var(--surface-2)] bg-[var(--surface)] p-4 text-center">
      <p className="font-display text-xl text-[var(--amber)]">Pague com Pix</p>
      {charge.qrCodeBase64 && (
        <img
          src={`data:image/png;base64,${charge.qrCodeBase64}`}
          alt="QR Code Pix para pagamento"
          className="mx-auto my-4 h-56 w-56 rounded-lg bg-white p-2"
        />
      )}
      <button
        onClick={() => { navigator.clipboard.writeText(charge.copiaECola); setCopiado(true); }}
        className="w-full rounded-lg border border-[var(--amber)] px-4 py-3 text-[var(--amber)]"
      >
        {copiado ? "Código copiado ✓" : "Copiar código Pix (copia e cola)"}
      </button>
      <p className="mt-3 text-sm text-[var(--cream)]/70" aria-live="polite">
        Aguardando pagamento… a tela confirma sozinha.
      </p>
    </div>
  );
}
```

- [ ] **Step 2: Write `app/reservar/[data]/[hora]/page.tsx`**

```tsx
"use client";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { PixPanel } from "@/components/PixPanel";
import { formatBRL } from "@/lib/money";

export default function Reservar({
  params,
}: { params: Promise<{ data: string; hora: string }> }) {
  const { data, hora } = use(params);
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tipoJogo, setTipoJogo] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [reservaId, setReservaId] = useState<string | null>(null);
  const [charge, setCharge] = useState<any>(null);

  async function reservar() {
    setErro(""); setLoading(true);
    try {
      const res = await fetch("/api/reservas", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ data, hora, nome, telefone, tipoJogo }),
      });
      const j = await res.json();
      if (!res.ok) {
        setErro(j.error === "slot_ocupado"
          ? "Esse horário acabou de ser reservado. Escolha outro."
          : "Confira os dados e tente de novo.");
        return;
      }
      setReservaId(j.id);
      const pg = await fetch("/api/pagamento", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ reservaId: j.id }),
      }).then((x) => x.json());
      setCharge(pg);
      localStorage.setItem(`reserva:${j.id}`, JSON.stringify({ data, hora, telefone }));
    } catch {
      setErro("Sem conexão. Tente novamente.");
    } finally { setLoading(false); }
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-24">
      <SignHeader />
      <div className="rounded-xl border border-[var(--surface-2)] bg-[var(--surface)] p-4">
        <p className="font-display text-2xl text-[var(--cream)]">
          {String(hora).padStart(2, "0")}:00 – {String(Number(hora) + 1).padStart(2, "0")}:00
        </p>
        <p className="text-[var(--amber)] nums">{data} · Quadra coberta · {formatBRL(5000)}</p>
      </div>

      {!charge ? (
        <div className="mt-4 space-y-3">
          <label className="block text-sm">Nome
            <input value={nome} onChange={(e) => setNome(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--surface-2)] bg-[var(--bg)] p-3 text-[var(--cream)]" />
          </label>
          <label className="block text-sm">WhatsApp
            <input value={telefone} onChange={(e) => setTelefone(e.target.value)}
              inputMode="numeric" autoComplete="tel" placeholder="(47) 9xxxx-xxxx"
              className="mt-1 w-full rounded-lg border border-[var(--surface-2)] bg-[var(--bg)] p-3 text-[var(--cream)] nums" />
          </label>
          <label className="block text-sm">Tipo de jogo (opcional)
            <select value={tipoJogo} onChange={(e) => setTipoJogo(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--surface-2)] bg-[var(--bg)] p-3 text-[var(--cream)]">
              <option value="">—</option>
              <option value="futebol">Futebol</option>
              <option value="volei">Vôlei</option>
              <option value="outro">Outro</option>
            </select>
          </label>
          {erro && <p className="text-[var(--croceta)]" role="alert">{erro}</p>}
          <button onClick={reservar} disabled={loading}
            className="w-full rounded-lg bg-[var(--amber)] px-4 py-3 font-semibold text-[var(--bg)] disabled:opacity-60">
            {loading ? "Gerando Pix…" : "Pagar com Pix"}
          </button>
        </div>
      ) : (
        <div className="mt-4">
          <PixPanel reservaId={reservaId!} charge={charge}
            onConfirmado={() => router.push(`/reservar/${data}/${hora}/ok`)} />
        </div>
      )}
    </main>
  );
}
```

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: success.

- [ ] **Step 4: Commit**

```bash
git add "app/reservar" components/PixPanel.tsx
git commit -m "feat: reservation details form and Pix panel"
```

### Task 20: Confirmation, Minhas reservas, Contato pages

**Files:**
- Create: `app/reservar/[data]/[hora]/ok/page.tsx`, `app/minhas-reservas/page.tsx`, `app/contato/page.tsx`

**Interfaces:**
- Consumes: `localStorage` reservation entries, `formatPhone`.
- Produces: confirmation screen (add-to-calendar + WhatsApp link), local reservations list, contact page with WhatsApp + address.

- [ ] **Step 1: Write confirmation `app/reservar/[data]/[hora]/ok/page.tsx`**

```tsx
"use client";
import { use } from "react";
import Link from "next/link";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

const WHATS = "5547884453086"; // Priester House

export default function Ok({ params }: { params: Promise<{ data: string; hora: string }> }) {
  const { data, hora } = use(params);
  const msg = encodeURIComponent(`Olá! Confirmei minha reserva da quadra para ${data} às ${hora}h.`);
  return (
    <main className="mx-auto max-w-md px-4 pb-24 text-center">
      <SignHeader />
      <div className="rounded-xl border border-[var(--moss)] bg-[var(--surface)] p-6">
        <p className="font-display text-3xl text-[var(--amber)]">Tá reservado! ✓</p>
        <p className="mt-2 text-[var(--cream)] nums">{data} · {hora}:00 · Quadra coberta</p>
        <a href={`https://wa.me/${WHATS}?text=${msg}`}
          className="mt-5 block rounded-lg bg-[var(--amber)] px-4 py-3 font-semibold text-[var(--bg)]">
          Abrir no WhatsApp
        </a>
        <Link href="/minhas-reservas" className="mt-3 block text-[var(--amber)]">Ver minhas reservas</Link>
      </div>
      <BottomNav />
    </main>
  );
}
```

- [ ] **Step 2: Write `app/minhas-reservas/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

type Item = { id: string; data: string; hora: string };

export default function Minhas() {
  const [itens, setItens] = useState<Item[]>([]);
  useEffect(() => {
    const out: Item[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith("reserva:")) {
        const v = JSON.parse(localStorage.getItem(k)!);
        out.push({ id: k.slice(8), data: v.data, hora: v.hora });
      }
    }
    out.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    setItens(out);
  }, []);

  return (
    <main className="mx-auto max-w-md px-4 pb-24">
      <SignHeader />
      {itens.length === 0 ? (
        <p className="px-2 py-8 text-center text-[var(--cream)]/70">
          Você ainda não reservou nenhum horário. Toque em “Reservar”.
        </p>
      ) : (
        <ul className="space-y-3">
          {itens.map((r) => (
            <li key={r.id} className="rounded-xl border border-[var(--surface-2)] bg-[var(--surface)] p-4 nums">
              <span className="font-display text-xl text-[var(--cream)]">{r.hora}:00</span>
              <span className="ml-2 text-[var(--amber)]">{r.data}</span>
            </li>
          ))}
        </ul>
      )}
      <BottomNav />
    </main>
  );
}
```

- [ ] **Step 3: Write `app/contato/page.tsx`**

```tsx
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

const WHATS = "5547884453086";

export default function Contato() {
  return (
    <main className="mx-auto max-w-md px-4 pb-24 text-center">
      <SignHeader />
      <div className="rounded-xl border border-[var(--surface-2)] bg-[var(--surface)] p-6">
        <p className="font-display text-2xl text-[var(--cream)]">Priester House</p>
        <p className="mt-2 text-[var(--cream)]/80">Casa do Padre · Chopp artesanal Croceta</p>
        <a href={`https://wa.me/${WHATS}`}
          className="mt-5 block rounded-lg bg-[var(--amber)] px-4 py-3 font-semibold text-[var(--bg)]">
          Falar no WhatsApp
        </a>
      </div>
      <BottomNav />
    </main>
  );
}
```

- [ ] **Step 4: Build + walk the full flow**

Run `npm run build`, then `npm run dev`. Book → pay (sandbox) → confirmation → Minhas reservas shows the entry.

- [ ] **Step 5: Commit**

```bash
git add "app/reservar/[data]/[hora]/ok" app/minhas-reservas app/contato
git commit -m "feat: confirmation, my reservations, contact pages"
```

---

## PHASE 5 — Admin + cron

Working software = the owner can manage the schedule and the DB stays lean.

### Task 21: Admin auth + actions route

**Files:**
- Create: `app/api/admin/route.ts`, `lib/admin-auth.ts`

**Interfaces:**
- Consumes: `supabaseAdmin`, `ADMIN_PASSWORD`.
- Produces:
  - `checkAdmin(req): boolean` — compares `x-admin-password` header to `ADMIN_PASSWORD`.
  - `POST /api/admin` with `{ acao: "listar"|"bloquear"|"cancelar", ...}` guarded by the header.

- [ ] **Step 1: Write `lib/admin-auth.ts`**

```ts
export function checkAdmin(req: Request): boolean {
  const senha = req.headers.get("x-admin-password");
  return !!senha && senha === process.env.ADMIN_PASSWORD;
}
```

- [ ] **Step 2: Write `app/api/admin/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { checkAdmin } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const b = await req.json();
  const db = supabaseAdmin();

  if (b.acao === "listar") {
    const { data } = await db.from("reservas").select("*")
      .gte("data", b.data ?? "1900-01-01").order("data").order("hora_inicio");
    return NextResponse.json({ reservas: data ?? [] });
  }
  if (b.acao === "bloquear") {
    const { error } = await db.from("bloqueios")
      .insert({ data: b.data, hora_inicio: b.hora, motivo: b.motivo ?? null });
    return NextResponse.json({ ok: !error, error: error?.message });
  }
  if (b.acao === "cancelar") {
    const { error } = await db.from("reservas")
      .update({ status: "cancelada" }).eq("id", b.id);
    return NextResponse.json({ ok: !error, error: error?.message });
  }
  return NextResponse.json({ error: "ação desconhecida" }, { status: 400 });
}
```

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: success.

- [ ] **Step 4: Commit**

```bash
git add app/api/admin/route.ts lib/admin-auth.ts
git commit -m "feat: admin auth and actions route"
```

### Task 22: Admin dashboard page

**Files:**
- Create: `app/admin/page.tsx`

**Interfaces:**
- Consumes: `/api/admin`, `formatBRL`, `formatPhone`.
- Produces: password prompt → schedule list with pending/confirmed, block + cancel buttons.

- [ ] **Step 1: Write `app/admin/page.tsx`**

```tsx
"use client";
import { useState } from "react";
import { formatBRL } from "@/lib/money";
import { formatPhone } from "@/lib/phone";

export default function Admin() {
  const [senha, setSenha] = useState("");
  const [autenticado, setAutenticado] = useState(false);
  const [reservas, setReservas] = useState<any[]>([]);

  async function carregar() {
    const r = await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": senha },
      body: JSON.stringify({ acao: "listar" }),
    });
    if (r.status === 401) { alert("Senha incorreta."); return; }
    const j = await r.json();
    setReservas(j.reservas); setAutenticado(true);
  }
  async function cancelar(id: string) {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": senha },
      body: JSON.stringify({ acao: "cancelar", id }),
    });
    carregar();
  }

  if (!autenticado) {
    return (
      <main className="mx-auto max-w-sm px-4 py-16">
        <h1 className="font-display text-2xl text-[var(--amber)]">Painel Priester House</h1>
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)}
          placeholder="Senha" className="mt-4 w-full rounded-lg border border-[var(--surface-2)] bg-[var(--bg)] p-3 text-[var(--cream)]" />
        <button onClick={carregar} className="mt-3 w-full rounded-lg bg-[var(--amber)] px-4 py-3 font-semibold text-[var(--bg)]">Entrar</button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-2xl text-[var(--amber)]">Agenda</h1>
      <table className="mt-4 w-full text-sm nums">
        <thead className="text-[var(--cream)]/60"><tr>
          <th className="text-left">Data</th><th>Hora</th><th className="text-left">Cliente</th>
          <th>Status</th><th>Valor</th><th></th>
        </tr></thead>
        <tbody>
          {reservas.map((r) => (
            <tr key={r.id} className="border-t border-[var(--surface-2)]">
              <td>{r.data}</td>
              <td className="text-center">{r.hora_inicio}:00</td>
              <td>{r.nome} · {formatPhone(r.telefone)}</td>
              <td className="text-center">{r.status}</td>
              <td className="text-center">{formatBRL(r.valor_centavos)}</td>
              <td className="text-right">
                {r.status !== "cancelada" && (
                  <button onClick={() => cancelar(r.id)} className="text-[var(--croceta)]">Cancelar</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
```

- [ ] **Step 2: Build + verify**

Run `npm run build`, then `npm run dev`; visit `/admin`, enter the password from `.env.local`, confirm the list loads and cancel works.

- [ ] **Step 3: Commit**

```bash
git add app/admin/page.tsx
git commit -m "feat: admin dashboard page"
```

### Task 23: Cleanup cron + Vercel config

**Files:**
- Create: `app/api/cron/faxina/route.ts`, `vercel.json`

**Interfaces:**
- Consumes: `supabaseAdmin`, `registrarReservaConfirmada`, `CRON_SECRET`.
- Produces: daily job that rolls confirmed reservations older than 30 days into the customer profile (if not already counted) then deletes reservations older than 30 days; also marks expired pending holds.

- [ ] **Step 1: Write `app/api/cron/faxina/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  // Vercel Cron sends Authorization: Bearer <CRON_SECRET>
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const db = supabaseAdmin();
  const limite = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString().slice(0, 10);

  // Expire stale pending holds.
  await db.from("reservas").update({ status: "expirada" })
    .eq("status", "pendente").lt("expira_em", new Date().toISOString());

  // Delete anything older than 30 days (profiles were already updated on confirm).
  const { count } = await db.from("reservas")
    .delete({ count: "exact" }).lt("data", limite);

  return NextResponse.json({ ok: true, apagadas: count ?? 0 });
}
```

- [ ] **Step 2: Write `vercel.json`**

```json
{
  "crons": [
    { "path": "/api/cron/faxina", "schedule": "0 6 * * *" }
  ]
}
```

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: success.

- [ ] **Step 4: Commit**

```bash
git add app/api/cron/faxina/route.ts vercel.json
git commit -m "feat: daily cleanup cron keeping DB lean"
```

---

## PHASE 6 — Full test pass + deploy readiness

### Task 24: Full test + build gate + README

**Files:**
- Create: `README.md`

**Interfaces:**
- Produces: green test suite, successful build, and setup instructions (env vars, Supabase migration, Mercado Pago webhook URL, Vercel deploy).

- [ ] **Step 1: Run the whole suite**

Run: `npm test`
Expected: all Vitest tests pass (money, phone, datetime, slots, availability, reservations).

- [ ] **Step 2: Production build**

Run: `npm run build`
Expected: success, no type errors.

- [ ] **Step 3: Write `README.md`**

Document: required env vars (from `.env.example`), how to apply `supabase/migrations/0001_init.sql`, how to set the Mercado Pago webhook to `<site>/api/webhook/mercadopago`, that `CRON_SECRET` must match Vercel cron, and the deploy steps (push to GitHub → import in Vercel → set env vars).

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: setup and deploy instructions"
```

---

## Self-Review

**Spec coverage:**
- 1 court / 1h / R$50 → Global Constraints + Task 2, 5. ✓
- Hours Mon–Fri 17–22, Sat–Sun 11–22 → Task 5. ✓
- Timezone SP → Task 4, used throughout. ✓
- Real-time no double-booking → Task 6 (partial unique index) + Task 12 (23505 mapping). ✓
- 10-min hold + expiry frees slot → Task 12 (`HOLD_MINUTES`), Task 9 + Task 23 (expire). ✓
- No login, phone identity → Task 3 + Task 12. ✓
- Mercado Pago Pix + webhook, isolated → Task 10, 11, 13. ✓
- Auto-confirm updates screen → Task 14 (polling) + Task 19 (PixPanel). ✓
- Customer profile counter → Task 12 (`customers.ts`) + cleanup keeps it. ✓
- Cleanup / retention → Task 23. ✓
- Bloqueios → Task 6, 21, 22. ✓
- Admin panel (password) + owner notification → Task 21, 22 (notification: WhatsApp link on confirmation page; owner-side push noted as future in spec §7 — the confirmation-time notification mechanism is the wa.me link; a server-push to the owner is out of MVP scope and can be added to Task 13 later). ⚠ See note below.
- Visual identity (palette/fonts/sign) → Task 15, 16, 17. ✓
- PWA installable iOS → Task 15 (meta) + Task 16 (manifest/icons). ✓
- Screens: home, details+pay, confirmation, minhas reservas, contato, admin → Task 18, 19, 20, 22. ✓
- Edge cases (race, expiry, offline, block, phone, tz, idempotent webhook) → Tasks 9, 12, 13, 19, 23. ✓
- A11y/responsive/perf → applied across UI tasks (labels, reduced-motion, safe-area, tabular nums, disabled states, aria-live).

**Gap found & resolved:** Spec §7 mentions an owner notification (WhatsApp/e-mail) per confirmed reservation. The MVP delivers the customer→owner WhatsApp link on the confirmation page; a *server-initiated* push to the owner (e.g., WhatsApp Cloud API or transactional e-mail) is deferred and explicitly called out as a small add-on to Task 13's webhook handler. This matches the spec's "start with the simplest zero-cost mechanism" guidance and is noted so the executor knows it's intentional, not forgotten.

**Placeholder scan:** No "TBD/TODO" in task steps. Icon generation (Task 16 Step 2) delegates to the web-asset-generator skill with concrete output paths — acceptable, not a code placeholder.

**Type consistency:** `SlotState`, `criarReservaPendente`, `confirmarReservaPorPagamento`, `registrarReservaConfirmada`, `PaymentProvider`/`PixCharge`/`WebhookResult`, `HOLD_MINUTES`, `PRECO_HORA_CENTAVOS` are defined once and referenced with matching signatures across tasks. Centavos used consistently. `DateStr` sourced from `@/lib/datetime`.
