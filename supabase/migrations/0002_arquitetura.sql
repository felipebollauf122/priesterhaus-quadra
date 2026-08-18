-- 0002_arquitetura.sql
-- Adota a arquitetura ampliada (quadras, horarios configuraveis, bloqueios
-- completos, config de reserva, admin via Supabase Auth, log de auditoria,
-- codigo de reserva, reserva de multiplas horas via grupo_id) preservando
-- nomes em portugues e sem perder dados existentes.

-- 1) Quadras (courts) -------------------------------------------------------
create table if not exists quadras (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text,
  preco_hora_centavos int not null default 5000,
  ativa boolean not null default true,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);

insert into quadras (nome, preco_hora_centavos)
  select 'Quadra', 5000
  where not exists (select 1 from quadras);

alter table reservas add column if not exists quadra_id uuid references quadras(id);
update reservas set quadra_id = (select id from quadras order by criada_em limit 1)
  where quadra_id is null;

-- 2) Clientes: id proprio, mantendo telefone como identidade natural -------
alter table clientes add column if not exists id uuid not null default gen_random_uuid();
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'clientes_id_unique') then
    alter table clientes add constraint clientes_id_unique unique (id);
  end if;
end $$;

-- 3) Reservas: codigo, grupo (multi-hora), observacao, cancelamento --------
alter table reservas add column if not exists codigo text;
alter table reservas add column if not exists grupo_id uuid;
alter table reservas add column if not exists observacao text;
alter table reservas add column if not exists cancelada_em timestamptz;
alter table reservas add column if not exists cancelada_por uuid;

create unique index if not exists reservas_codigo_idx on reservas (codigo) where codigo is not null;
create index if not exists reservas_grupo_idx on reservas (grupo_id);

-- Insercao atomica de grupo (1 linha por hora): qualquer conflito de slot
-- derruba a transacao inteira ("tudo ou nada").
create or replace function criar_reserva_grupo(
  p_data date,
  p_horas int[],
  p_nome text,
  p_telefone text,
  p_tipo_jogo text,
  p_observacao text,
  p_valor_centavos int,
  p_expira_em timestamptz,
  p_codigo text,
  p_quadra_id uuid
) returns uuid
language plpgsql
as $$
declare
  v_grupo uuid := gen_random_uuid();
  v_hora int;
begin
  update reservas set status = 'expirada'
   where status = 'pendente'
     and data = p_data
     and hora_inicio = any(p_horas)
     and expira_em < now();

  foreach v_hora in array p_horas loop
    insert into reservas (data, hora_inicio, nome, telefone, tipo_jogo, observacao,
                          status, valor_centavos, expira_em, grupo_id, codigo, quadra_id)
    values (p_data, v_hora, p_nome, p_telefone, p_tipo_jogo, p_observacao,
            'pendente', p_valor_centavos, p_expira_em, v_grupo, p_codigo, p_quadra_id);
  end loop;

  return v_grupo;
end;
$$;

-- 4) Bloqueios: intervalo de horas ou dia inteiro, com autoria -------------
alter table bloqueios alter column hora_inicio drop not null;
alter table bloqueios add column if not exists hora_fim int check (hora_fim between 0 and 23);
alter table bloqueios add column if not exists criado_por uuid;
alter table bloqueios add column if not exists criado_em timestamptz not null default now();
alter table bloqueios drop constraint if exists bloqueios_data_hora_inicio_key;
create unique index if not exists bloqueios_unico_idx
  on bloqueios (data, coalesce(hora_inicio, -1), coalesce(hora_fim, -1));

-- 5) Horarios de funcionamento (configuravel, ja nasce com as regras atuais)
create table if not exists horarios_funcionamento (
  id uuid primary key default gen_random_uuid(),
  dia_semana int not null unique check (dia_semana between 0 and 6),
  hora_abertura int not null check (hora_abertura between 0 and 23),
  hora_fechamento int not null check (hora_fechamento between 0 and 23),
  ativo boolean not null default true
);

insert into horarios_funcionamento (dia_semana, hora_abertura, hora_fechamento, ativo)
  select d.dia, case when d.dia in (0,6) then 11 else 17 end, 22, true
  from unnest(array[0,1,2,3,4,5,6]) as d(dia)
  where not exists (select 1 from horarios_funcionamento where dia_semana = d.dia);

-- 6) Configuracoes de reserva (singleton) -----------------------------------
create table if not exists configuracoes_reserva (
  id boolean primary key default true check (id),
  horas_minimas int not null default 1,
  horas_maximas int not null default 4,
  intervalo_minutos int not null default 60,
  dias_antecedencia int not null default 60
);

insert into configuracoes_reserva (id) select true
  where not exists (select 1 from configuracoes_reserva);

-- 7) Perfis administrativos (Supabase Auth) ---------------------------------
create table if not exists perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  role text not null default 'admin' check (role in ('admin','manager')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- 8) Log de atividade administrativa ----------------------------------------
create table if not exists logs_admin (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users(id),
  acao text not null,
  entidade_tipo text,
  entidade_id text,
  detalhes jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists logs_admin_criado_idx on logs_admin (criado_em desc);

-- 9) RLS: tudo passa pela service_role no servidor; RLS aqui e defesa extra.
alter table reservas enable row level security;
alter table clientes enable row level security;
alter table bloqueios enable row level security;
alter table quadras enable row level security;
alter table horarios_funcionamento enable row level security;
alter table configuracoes_reserva enable row level security;
alter table perfis enable row level security;
alter table logs_admin enable row level security;

drop policy if exists quadras_leitura_publica on quadras;
create policy quadras_leitura_publica on quadras for select using (ativa);

drop policy if exists horarios_leitura_publica on horarios_funcionamento;
create policy horarios_leitura_publica on horarios_funcionamento for select using (true);

drop policy if exists perfis_proprio on perfis;
create policy perfis_proprio on perfis for select using (auth.uid() = id);

-- Nenhuma policy de escrita publica em nenhuma tabela: apenas a service_role
-- (usada nas API routes do servidor) grava, e ela ignora RLS por definicao.
