-- 0003_notificacoes.sql
-- Push notifications (web push) para admin e cliente, mais o feed de eventos
-- do admin. Aditiva, nao mexe no que ja existe.

-- 1) Inscricoes de push (admin e cliente na mesma tabela: admin_id preenchido
--    para o painel, telefone preenchido para o cliente que fez uma reserva).
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  telefone text,
  admin_id uuid references auth.users(id) on delete cascade,
  plataforma text,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index if not exists push_subscriptions_telefone_idx on push_subscriptions (telefone);
create index if not exists push_subscriptions_admin_idx on push_subscriptions (admin_id);

-- 2) Feed de notificacoes do admin (nova venda, cancelamento, pix expirado...)
create table if not exists notificacoes_admin (
  id uuid primary key default gen_random_uuid(),
  tipo text not null,
  titulo text not null,
  mensagem text not null,
  metadata jsonb,
  lida boolean not null default false,
  criada_em timestamptz not null default now()
);
create index if not exists notificacoes_admin_criada_idx on notificacoes_admin (criada_em desc);

-- 3) Flags de lembrete no cliente, pra idempotencia do cron.
alter table reservas add column if not exists lembrete_dia_enviado boolean not null default false;
alter table reservas add column if not exists lembrete_horas_enviado boolean not null default false;

-- 4) RLS: mesmo padrao das outras tabelas — so a service_role (API routes do
--    servidor) grava e le; nenhuma policy publica de escrita ou leitura.
alter table push_subscriptions enable row level security;
alter table notificacoes_admin enable row level security;
