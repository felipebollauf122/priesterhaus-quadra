# Priester House — Reserva de Quadra

Site + PWA para os clientes da **Priester House** reservarem e pagarem (Pix) a quadra
coberta. Agenda em tempo real (sem reserva dupla), reserva de 1 ou várias horas seguidas
num Pix só, pagamento via Mercado Pago, painel admin completo (agenda, reservas,
relatórios, configurações), e estética alemã rústica de cervejaria.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · Supabase (Postgres +
Auth) · Mercado Pago (Pix) · Vitest · deploy na Vercel.

## Regras

- 1 quadra coberta (arquitetura já suporta mais no futuro, tabela `quadras`).
- Preço e horário de funcionamento **configuráveis** pelo admin (`/admin/configuracoes`);
  hoje começam em R$ 50,00/hora, Seg–Sex 17h–22h, Sáb–Dom 11h–22h, fuso America/Sao_Paulo.
- Reserva de 1 até N horas **seguidas** (sem buracos) num único Pix; limite min/máx de
  horas também configurável.
- Reserva pendente segura o(s) horário(s) por **10 minutos**; sem pagamento, expira e libera.
- Cliente sem login (identificado pelo telefone normalizado). Admin com login (e-mail/senha
  via Supabase Auth).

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
| `NEXT_PUBLIC_SITE_URL` | URL pública do site | ex.: `https://reserva.priesterhouse.com.br` |
| `CRON_SECRET` | Segredo dos crons (limpeza e lembretes) | você define (o mesmo na Vercel e no crontab da VPS) |
| `NEXT_PUBLIC_WHATSAPP` | WhatsApp da lanchonete (formato wa.me) | ex.: `5547884453086` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Chave pública VAPID (push notifications) | gere com `node -e "console.log(require('web-push').generateVAPIDKeys())"` |
| `VAPID_PRIVATE_KEY` | Chave privada VAPID (secreta, só no servidor) | mesmo comando acima |
| `VAPID_SUBJECT` | Contato do remetente das notificações | `mailto:contato@priesterhaus.com.br` |

> **Nunca** commite `.env.local` — já está no `.gitignore`. A `SUPABASE_SERVICE_ROLE_KEY`
> e o `MERCADOPAGO_ACCESS_TOKEN` são segredos e vivem apenas no servidor.

## Banco de dados (Supabase)

Aplique as migrations **em ordem**, uma vez, no seu projeto Supabase:

1. Supabase → **SQL Editor** → cole o conteúdo de
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) → **Run**.
2. Repita com [`supabase/migrations/0002_arquitetura.sql`](supabase/migrations/0002_arquitetura.sql).
3. Repita com [`supabase/migrations/0003_notificacoes.sql`](supabase/migrations/0003_notificacoes.sql).

A `0001` cria `reservas`, `clientes`, `bloqueios` e o índice único parcial
`reservas_slot_ativo` — é ele que **impede reserva dupla** no nível do banco. A `0002`
adiciona `quadras`, `horarios_funcionamento`, `configuracoes_reserva`, `perfis`,
`logs_admin`, a função `criar_reserva_grupo` (reserva atômica de várias horas, tudo-ou-nada)
e RLS nas tabelas. A `0003` adiciona `push_subscriptions`, `notificacoes_admin` e as flags
de lembrete em `reservas` — nada é destruído, tudo via `alter table`/`create if not exists`.

### Criar o primeiro admin (Supabase Auth)

O painel `/admin` usa login por e-mail/senha do Supabase Auth (não é mais senha única em
env var). Pra criar o primeiro usuário admin:

1. Supabase → **Authentication → Users → Add user** → informe e-mail e senha, e marque
   "Auto Confirm User".
2. Supabase → **SQL Editor** → rode (trocando o e-mail):

   ```sql
   insert into perfis (id, nome, role)
   select id, 'Felipe', 'admin' from auth.users where email = 'seu-email@exemplo.com';
   ```

Sem uma linha em `perfis`, o login até funciona no Supabase Auth mas a API do admin
recusa (401) — é a tabela `perfis` que autoriza, não só estar autenticado.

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
4. Deploy. O `vercel.json` já agenda os crons diários — limpeza
   (`/api/cron/faxina`, 06:00 UTC) e geração de horários fixos
   (`/api/cron/horarios-fixos`, 05:00 UTC) — a Vercel envia
   `Authorization: Bearer <CRON_SECRET>`, então o `CRON_SECRET` na Vercel deve
   ser o mesmo do ambiente.

## Notificações (push)

Duas frentes, ambas por **web push** (VAPID — sem custo, sem conta em serviço nenhum):

- **Admin**: sino no painel (`/admin`, qualquer página) com feed das notificações
  (`notificacoes_admin`) + alerta push no navegador. Dispara em: nova venda confirmada
  (Pix ou manual), reserva cancelada, e Pix que expirou sem pagar (venda perdida). O botão
  "Ativar alerta no navegador" no sino pede a permissão do navegador.
- **Cliente**: pede permissão na primeira visita ao site (ou mostra um mini-tutorial de
  "adicionar à tela de início" no iPhone, porque o Safari só entrega push pra app
  instalado) e de novo na tela de confirmação da reserva, já ligando a inscrição ao
  telefone. Lembra **1 dia antes** e **algumas horas antes** (`app/api/cron/lembretes`).

### Cron dos lembretes de cliente

O lembrete de "1 dia antes" cabe no cron diário já existente, mas o de "algumas horas
antes" precisa rodar várias vezes ao dia — e o plano grátis da Vercel só permite cron
1×/dia. Como o projeto já tem uma VPS na Hostinger disponível, a rota
[`/api/cron/lembretes`](app/api/cron/lembretes/route.ts) foi feita pra ser chamada de fora
por um `crontab` nela (idempotente: cada reserva só recebe cada lembrete uma vez, então
rodar a cada 15–30min é seguro):

```bash
# na VPS, crontab -e (não mexe em mais nada que já roda lá):
*/15 * * * * curl -fsS -H "Authorization: Bearer SEU_CRON_SECRET" https://SEU_DOMINIO/api/cron/lembretes >/dev/null 2>&1
```

Troque `SEU_CRON_SECRET` pelo mesmo valor de `CRON_SECRET` configurado na Vercel, e
`SEU_DOMINIO` pelo domínio de produção. Não precisa de container nem porta — é só uma
chamada HTTP de saída.

## Horários fixos (recorrentes)

Em **Admin → Fixos** (`/admin/horarios-fixos`) dá pra cadastrar clientes que jogam toda
semana no mesmo dia/horário (ex.: "João toda quarta 20h"). O cron diário
[`/api/cron/horarios-fixos`](app/api/cron/horarios-fixos/route.ts) materializa as próximas
8 semanas de cada horário fixo ativo como reservas normais (confirmadas direto, sem Pix,
sem notificar o admin de "nova venda" toda semana). É idempotente: cancelar uma ocorrência
pela Agenda pula só aquela semana — o cron nunca a recria. O botão "Gerar agora" na própria
tela roda a mesma geração na hora, sem esperar o cron do dia seguinte.

## Limpeza automática / retenção

O cron diário [`/api/cron/faxina`](app/api/cron/faxina/route.ts):
- marca como `expirada` as reservas pendentes que passaram dos 10 min;
- **apaga** reservas com mais de 30 dias.

O histórico do cliente (`total_reservas`, `total_gasto_centavos`, `ultimo_jogo`) é somado
em `clientes` **na confirmação do pagamento** — então apagar reservas antigas não perde a
memória do negócio, e o banco fica sempre enxuto (cabe folgado no plano grátis do Supabase).

## Painel admin

Acesse `/admin` e entre com e-mail/senha (ver "Criar o primeiro admin" acima).

- **Painel** (`/admin`) — faturamento e reservas de hoje, próxima reserva.
- **Agenda** (`/admin/agenda`) — visão do dia, cancelar reserva, bloquear horário/dia.
- **Reservas** (`/admin/reservas`) — lista com filtros/busca e criação manual (reserva
  presencial, confirmada na hora, sem Pix).
- **Relatórios** (`/admin/relatorios`) — faturamento, nº de reservas, horas alugadas,
  ticket médio, taxa de ocupação por período.
- **Configurações** (`/admin/configuracoes`) — preço/hora e limites de duração da reserva.

Toda ação do admin fica registrada em `logs_admin` (auditoria).

## Estrutura

```
app/            páginas (home, reservar, confirmação, minhas-reservas, contato, admin/*)
  api/          rotas de servidor (disponibilidade, reservas, pagamento, webhook, admin, cron)
components/     UI (SignHeader, BottomNav, DayPicker, SlotGrid, SummaryBar, PixPanel,
                admin/AdminNav)
lib/            lógica pura + integrações (slots, horas, phone, money, datetime,
                availability, reservations, customers, quadras, horarios, bloqueios,
                configuracoes, relatorios, logs, admin-auth, admin-context, supabase/,
                payments/)
supabase/       migrations SQL (0001 init, 0002 arquitetura ampliada)
tests/          testes Vitest (money, phone, datetime, slots, horas, availability, reservations)
```
