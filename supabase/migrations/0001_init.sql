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
