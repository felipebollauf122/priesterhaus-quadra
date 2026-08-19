-- 0004_horarios_fixos.sql
-- Horarios fixos (recorrentes): cliente que joga toda semana no mesmo dia/hora.
-- Cada ocorrencia gerada vira uma linha normal em `reservas`, marcada com
-- horario_fixo_id, reaproveitando 100% do fluxo existente de cancelamento e
-- exibicao na Agenda.

create table if not exists horarios_fixos (
  id uuid primary key default gen_random_uuid(),
  quadra_id uuid references quadras(id),
  dia_semana int not null check (dia_semana between 0 and 6),
  hora_inicio int not null check (hora_inicio between 0 and 23),
  hora_fim int not null check (hora_fim between hora_inicio and 23),
  nome text not null,
  telefone text not null,
  tipo_jogo text,
  observacao text,
  ativo boolean not null default true,
  criado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table reservas add column if not exists horario_fixo_id uuid references horarios_fixos(id) on delete set null;
create index if not exists reservas_horario_fixo_idx on reservas (horario_fixo_id);

-- RLS: sem policy publica — apenas a service_role (usada nas API routes do
-- servidor) grava e le, mesmo padrao de bloqueios/logs_admin.
alter table horarios_fixos enable row level security;
