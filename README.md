# Priester House — Reserva de Quadra

Site + PWA para os clientes da **Priester House** reservarem e pagarem (Pix) a quadra
coberta. Agenda em tempo real (sem reserva dupla), pagamento via Mercado Pago, painel
admin, e estética alemã rústica de cervejaria.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · Supabase (Postgres) ·
Mercado Pago (Pix) · Vitest · deploy na Vercel.

## Regras

- 1 quadra coberta, slots de 1h, **R$ 50,00/hora**.
- Seg–Sex 17h–22h · Sáb–Dom 11h–22h · fuso America/Sao_Paulo.
- Reserva pendente segura o horário por **10 minutos**; sem pagamento, expira e libera.
- Cliente sem login (identificado pelo telefone normalizado).

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local   # preencha os valores (ver abaixo)
npm run dev                  # http://localhost:3000
npm test                     # roda a suíte Vitest
npm run build                # build de produção
```

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha:

| Variável | O que é | Onde pegar |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública (anon) | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de serviço (secreta, só no servidor) | Supabase → Settings → API |
| `MERCADOPAGO_ACCESS_TOKEN` | Access Token do Mercado Pago | Mercado Pago → Suas integrações → Credenciais |
| `MERCADOPAGO_WEBHOOK_SECRET` | (reservado, opcional) | — |
| `ADMIN_PASSWORD` | Senha do painel `/admin` | você define |
| `NEXT_PUBLIC_SITE_URL` | URL pública do site | ex.: `https://reserva.priesterhouse.com.br` |
| `CRON_SECRET` | Segredo do cron de limpeza | você define (o mesmo na Vercel) |
| `NEXT_PUBLIC_WHATSAPP` | WhatsApp da lanchonete (formato wa.me) | ex.: `5547884453086` |

> **Nunca** commite `.env.local` — já está no `.gitignore`. A `SUPABASE_SERVICE_ROLE_KEY`
> e o `MERCADOPAGO_ACCESS_TOKEN` são segredos e vivem apenas no servidor.

## Banco de dados (Supabase)

Aplique a migration uma vez, no seu projeto Supabase:

1. Supabase → **SQL Editor** → cole o conteúdo de
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) → **Run**.

Isso cria as tabelas `reservas`, `clientes`, `bloqueios` e o índice único parcial
`reservas_slot_ativo` — é ele que **impede reserva dupla** no nível do banco (dois
pedidos no mesmo dia/hora: o segundo é recusado).

## Mercado Pago (Pix)

1. Crie uma aplicação em Mercado Pago → **Suas integrações**.
2. Pegue o **Access Token** (comece pelo de **teste/sandbox** para validar sem dinheiro
   real) e coloque em `MERCADOPAGO_ACCESS_TOKEN`.
3. Configure o **webhook** apontando para `<NEXT_PUBLIC_SITE_URL>/api/webhook/mercadopago`
   (eventos de pagamento). É esse webhook que confirma a reserva automaticamente quando o
   Pix cai.

A integração fica isolada em [`lib/payments/`](lib/payments/) atrás de uma interface
(`PaymentProvider`). Para trocar de provedor no futuro (Ton, Pagar.me…), basta
implementar essa interface — o resto do app não muda.

## Deploy na Vercel

1. Suba o repositório no GitHub.
2. Na Vercel, **Import Project** → selecione o repo.
3. Em **Settings → Environment Variables**, cadastre todas as variáveis da tabela acima
   (use as credenciais de **produção** do Mercado Pago quando for pro ar de verdade).
4. Deploy. O `vercel.json` já agenda o cron de limpeza diário
   (`/api/cron/faxina`, 06:00 UTC) — a Vercel envia `Authorization: Bearer <CRON_SECRET>`,
   então o `CRON_SECRET` na Vercel deve ser o mesmo do ambiente.

## Limpeza automática / retenção

O cron diário [`/api/cron/faxina`](app/api/cron/faxina/route.ts):
- marca como `expirada` as reservas pendentes que passaram dos 10 min;
- **apaga** reservas com mais de 30 dias.

O histórico do cliente (`total_reservas`, `total_gasto_centavos`, `ultimo_jogo`) é somado
em `clientes` **na confirmação do pagamento** — então apagar reservas antigas não perde a
memória do negócio, e o banco fica sempre enxuto (cabe folgado no plano grátis do Supabase).

## Painel admin

Acesse `/admin`, entre com `ADMIN_PASSWORD`. Dá para ver a agenda, **cancelar** reservas e
**bloquear** horários (manutenção, evento, chuva).

## Estrutura

```
app/            páginas (home, reservar, confirmação, minhas-reservas, contato, admin)
  api/          rotas de servidor (disponibilidade, reservas, pagamento, webhook, admin, cron)
components/     UI (SignHeader, BottomNav, DayPicker, SlotGrid, PixPanel)
lib/            lógica pura + integrações (slots, phone, money, datetime, availability,
                reservations, customers, supabase/, payments/)
supabase/       migration SQL
tests/          testes Vitest (money, phone, datetime, slots, availability, reservations)
```
