-- =============================================================
--  LABORCLIN · CRM Comercial — Schema Supabase (PostgreSQL)
--  Rodar no SQL Editor do Supabase (ou como migration).
--  Perfis: admin e consultor.
-- =============================================================

create extension if not exists "uuid-ossp";
create extension if not exists "unaccent";

-- ============ ENUMS ============
create type app_role        as enum ('admin','consultor');
create type follow_status   as enum ('pendente','feito','cancelado');
create type demanda_tipo    as enum ('demanda','objecao');
create type demanda_status  as enum ('aberta','resolvida');
create type medico_classe   as enum ('A','B','C');

-- ============ PROFILES (1:1 com auth.users) ============
create table profile (
  id          uuid primary key references auth.users(id) on delete cascade,
  nome        text not null default '',
  role        app_role not null default 'consultor',
  ativo       boolean not null default true,
  created_at  timestamptz not null default now()
);

-- helper: o usuário atual é admin?
create or replace function is_admin() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from profile where id = auth.uid() and role = 'admin');
$$;

-- cria profile automaticamente no signup
create or replace function handle_new_user() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  insert into profile (id, nome)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome',''));
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ============ LOOKUPS ============
create table especialidade (
  id    uuid primary key default uuid_generate_v4(),
  nome  text not null unique
);

create table convenio (
  id        uuid primary key default uuid_generate_v4(),
  sigla     text not null unique,   -- coluna "Sigla convênio" do CSV
  descricao text                    -- preenchida à mão (você vai incluir)
);

create table exame (
  id        uuid primary key default uuid_generate_v4(),
  descricao text not null unique    -- coluna "Descrição exame" do CSV
);

-- ============ MÉDICO ============
create table medico (
  id               uuid primary key default uuid_generate_v4(),
  nome             text not null,   -- coluna "Nome médico" do CSV
  nome_norm        text,            -- normalizado p/ dedupe (trigger abaixo)
  especialidade_id uuid references especialidade(id),  -- << À MÃO no cadastro
  clinica          text,
  telefone         text,
  email            text,
  endereco         text,
  regiao           text,
  classe           medico_classe,
  responsavel_id   uuid references profile(id),         -- consultor dono da conta
  observacoes      text,
  created_at       timestamptz not null default now()
);

create or replace function set_medico_norm() returns trigger
  language plpgsql as $$
begin
  new.nome_norm := lower(unaccent(coalesce(new.nome,'')));
  return new;
end; $$;

create trigger medico_norm_trg
  before insert or update of nome on medico
  for each row execute function set_medico_norm();

create unique index medico_nome_norm_uq on medico(nome_norm);
create index medico_resp_idx on medico(responsavel_id);
create index medico_esp_idx  on medico(especialidade_id);

-- ============ IMPORTAÇÃO + FATO (do CSV) ============
create table importacao (
  id            uuid primary key default uuid_generate_v4(),
  arquivo       text,
  competencia   date not null,        -- 1º dia do mês de referência
  linhas_total  int default 0,
  criado_por    uuid references profile(id),
  created_at    timestamptz not null default now()
);

-- 1 linha por (médico, exame, convênio, mês) com a contagem agregada.
-- A unique key torna a REIMPORTAÇÃO idempotente: subir o mesmo mês
-- de novo sobrescreve a quantidade, não duplica.
create table solicitacao (
  id             uuid primary key default uuid_generate_v4(),
  medico_id      uuid not null references medico(id) on delete cascade,
  exame_id       uuid not null references exame(id),
  convenio_id    uuid not null references convenio(id),
  competencia    date not null,
  quantidade     int  not null default 0,
  importacao_id  uuid references importacao(id),
  unique (medico_id, exame_id, convenio_id, competencia)
);

create index solic_medico_idx on solicitacao(medico_id);
create index solic_exame_idx  on solicitacao(exame_id);
create index solic_comp_idx   on solicitacao(competencia);

-- ============ CAMADA CRM ============
create table visita (
  id            uuid primary key default uuid_generate_v4(),
  medico_id     uuid not null references medico(id) on delete cascade,
  consultor_id  uuid not null references profile(id),
  data          date not null default current_date,
  apresentado   text,    -- o que foi apresentado
  reacao        text,    -- reação do médico
  proximo_passo text,    -- próximo passo combinado
  created_at    timestamptz not null default now()
);
create index visita_medico_idx on visita(medico_id);

create table follow_up (
  id             uuid primary key default uuid_generate_v4(),
  medico_id      uuid not null references medico(id) on delete cascade,
  visita_id      uuid references visita(id) on delete set null,
  data_prevista  date not null,
  objetivo       text,
  status         follow_status not null default 'pendente',
  responsavel_id uuid references profile(id),
  created_at     timestamptz not null default now()
);
create index fu_pendente_idx on follow_up(data_prevista) where status = 'pendente';

create table demanda (
  id               uuid primary key default uuid_generate_v4(),
  medico_id        uuid not null references medico(id) on delete cascade,
  tipo             demanda_tipo not null default 'demanda',
  descricao        text not null,        -- ex: "precisa de Vitamina D em 24h"
  status           demanda_status not null default 'aberta',
  origem_visita_id uuid references visita(id) on delete set null,
  created_at       timestamptz not null default now()
);
create index demanda_medico_idx on demanda(medico_id);

-- =============================================================
--  VIEWS / FUNÇÕES DE ANÁLISE
-- =============================================================

-- Ranking exame × médico
create or replace view v_ranking_exame_medico as
  select m.id as medico_id, m.nome as medico,
         e.id as exame_id,  e.descricao as exame,
         sum(s.quantidade) as total
  from solicitacao s
  join medico m on m.id = s.medico_id
  join exame  e on e.id = s.exame_id
  group by m.id, m.nome, e.id, e.descricao;

-- Volume mensal por médico (sparklines / tendência)
create or replace view v_medico_volume_mes as
  select medico_id, competencia, sum(quantidade) as quantidade
  from solicitacao
  group by medico_id, competencia;

-- Convênio principal de cada médico (% do volume total)
create or replace view v_medico_convenio_principal as
with ranked as (
  select s.medico_id,
         c.sigla as convenio,
         sum(s.quantidade) as qtd,
         sum(sum(s.quantidade)) over (partition by s.medico_id) as total,
         row_number() over (
           partition by s.medico_id order by sum(s.quantidade) desc
         ) as rn
  from solicitacao s
  join convenio c on c.id = s.convenio_id
  group by s.medico_id, c.sigla
)
select medico_id, convenio, qtd,
       round(100.0 * qtd / nullif(total, 0))::int as pct
from ranked
where rn = 1;

-- Resumo por médico (volume + última visita + dias sem visita)
create or replace view v_medico_resumo as
  select m.id as medico_id, m.nome, m.especialidade_id, m.responsavel_id, m.classe,
    coalesce(sum(s.quantidade),0) as total_exames,
    round(coalesce(sum(s.quantidade),0)
          / nullif(count(distinct s.competencia),0)::numeric, 0) as media_mes,
    (select v.data from visita v where v.medico_id = m.id
       order by v.data desc limit 1) as ultima_visita,
    (current_date - (select v.data from visita v where v.medico_id = m.id
       order by v.data desc limit 1)) as dias_sem_visita
  from medico m
  left join solicitacao s on s.medico_id = m.id
  group by m.id;

-- Benchmark por especialidade × exame (precisa da especialidade preenchida)
create or replace view v_benchmark_esp_exame as
  with base as (
    select m.especialidade_id, s.exame_id, s.medico_id, sum(s.quantidade) as qtd
    from solicitacao s
    join medico m on m.id = s.medico_id
    where m.especialidade_id is not null
    group by m.especialidade_id, s.exame_id, s.medico_id
  ),
  peers as (
    select especialidade_id, count(*) as total_medicos
    from medico where especialidade_id is not null
    group by especialidade_id
  )
  select b.especialidade_id, b.exame_id,
    count(distinct b.medico_id) as medicos_pedem,
    p.total_medicos,
    round(count(distinct b.medico_id)::numeric / p.total_medicos, 2) as penetracao,
    round(avg(b.qtd), 1) as media_qtd_peer
  from base b
  join peers p using (especialidade_id)
  group by b.especialidade_id, b.exame_id, p.total_medicos;

-- >>> A FEATURE QUE VOCÊ DESCREVEU <<<
-- Dois clínicos gerais: um pede muito de um exame, o outro não.
-- Esta função lista, para UM médico, os exames que os PARES da mesma
-- especialidade pedem bastante mas ele pede pouco/nada — ou seja, o que
-- o consultor deve apresentar/oferecer na próxima visita.
create or replace function oportunidades_medico(p_medico uuid)
  returns table(
    exame          text,
    qtd_medico     int,
    penetracao     numeric,   -- % dos pares que pedem o exame
    media_qtd_peer numeric,   -- média de pedidos entre os pares
    score          numeric    -- gap × penetração (prioridade)
  )
  language sql stable as $$
  with esp as (select especialidade_id from medico where id = p_medico)
  select ex.descricao,
         coalesce(sm.qtd, 0)::int,
         bm.penetracao,
         bm.media_qtd_peer,
         round((bm.media_qtd_peer - coalesce(sm.qtd,0)) * bm.penetracao, 1) as score
  from v_benchmark_esp_exame bm
  join esp   on esp.especialidade_id = bm.especialidade_id
  join exame ex on ex.id = bm.exame_id
  left join (
    select exame_id, sum(quantidade) as qtd
    from solicitacao where medico_id = p_medico
    group by exame_id
  ) sm on sm.exame_id = bm.exame_id
  where bm.penetracao >= 0.4                        -- exame comum na especialidade
    and coalesce(sm.qtd,0) < bm.media_qtd_peer * 0.5 -- ele pede bem menos que os pares
  order by score desc;
$$;

-- =============================================================
--  RLS — admin vê tudo; consultor vê a base toda (p/ ranking e
--  comparação entre pares) e escreve só na própria carteira.
-- =============================================================
alter table profile      enable row level security;
alter table especialidade enable row level security;
alter table convenio     enable row level security;
alter table exame        enable row level security;
alter table medico       enable row level security;
alter table importacao   enable row level security;
alter table solicitacao  enable row level security;
alter table visita       enable row level security;
alter table follow_up    enable row level security;
alter table demanda      enable row level security;

-- profile
create policy profile_read  on profile for select using (id = auth.uid() or is_admin());
create policy profile_upd   on profile for update using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());
create policy profile_admin on profile for all    using (is_admin()) with check (is_admin());

-- lookups + fato: leitura p/ qualquer autenticado, escrita admin
-- (a importação roda com service role, que ignora RLS)
create policy esp_read  on especialidade for select using (auth.uid() is not null);
create policy esp_write on especialidade for all    using (is_admin()) with check (is_admin());

create policy conv_read  on convenio for select using (auth.uid() is not null);
create policy conv_write on convenio for all    using (is_admin()) with check (is_admin());

create policy exame_read  on exame for select using (auth.uid() is not null);
create policy exame_write on exame for all    using (is_admin()) with check (is_admin());

create policy imp_read  on importacao for select using (auth.uid() is not null);
create policy imp_write on importacao for all    using (is_admin()) with check (is_admin());

create policy solic_read  on solicitacao for select using (auth.uid() is not null);
create policy solic_write on solicitacao for all    using (is_admin()) with check (is_admin());

-- medico: todos leem (necessário p/ comparação por especialidade);
-- consultor cria/edita a própria carteira; admin tudo
create policy medico_read on medico for select using (auth.uid() is not null);
create policy medico_ins  on medico for insert with check (is_admin() or responsavel_id = auth.uid());
create policy medico_upd  on medico for update using (is_admin() or responsavel_id = auth.uid())
                                    with check (is_admin() or responsavel_id = auth.uid());
create policy medico_del  on medico for delete using (is_admin());

-- visita: admin tudo; consultor só as suas
create policy visita_read on visita for select using (is_admin() or consultor_id = auth.uid());
create policy visita_ins  on visita for insert with check (is_admin() or consultor_id = auth.uid());
create policy visita_upd  on visita for update using (is_admin() or consultor_id = auth.uid())
                                    with check (is_admin() or consultor_id = auth.uid());
create policy visita_del  on visita for delete using (is_admin() or consultor_id = auth.uid());

-- follow_up: admin tudo; consultor responsável
create policy fu_read on follow_up for select using (is_admin() or responsavel_id = auth.uid());
create policy fu_ins  on follow_up for insert with check (is_admin() or responsavel_id = auth.uid());
create policy fu_upd  on follow_up for update using (is_admin() or responsavel_id = auth.uid())
                                  with check (is_admin() or responsavel_id = auth.uid());
create policy fu_del  on follow_up for delete using (is_admin() or responsavel_id = auth.uid());

-- demanda/objeção: admin tudo; consultor da carteira do médico
create policy demanda_read on demanda for select using (
  is_admin() or exists (select 1 from medico m where m.id = demanda.medico_id and m.responsavel_id = auth.uid()));
create policy demanda_ins on demanda for insert with check (
  is_admin() or exists (select 1 from medico m where m.id = demanda.medico_id and m.responsavel_id = auth.uid()));
create policy demanda_upd on demanda for update using (
  is_admin() or exists (select 1 from medico m where m.id = demanda.medico_id and m.responsavel_id = auth.uid()));
create policy demanda_del on demanda for delete using (
  is_admin() or exists (select 1 from medico m where m.id = demanda.medico_id and m.responsavel_id = auth.uid()));

-- ============ SEED OPCIONAL DE ESPECIALIDADES ============
insert into especialidade (nome) values
  ('Clínico Geral'),('Cardiologia'),('Endocrinologia'),('Ginecologia'),
  ('Pediatria'),('Ortopedia'),('Urologia'),('Dermatologia'),
  ('Reumatologia'),('Nefrologia'),('Ginecologia/Obstetrícia'),('Outra')
on conflict (nome) do nothing;
