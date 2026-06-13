-- =============================================================
--  LABORCLIN · Migration 02 — análises materializadas
--  Rodar DEPOIS do schema.sql (que cria as views simples).
--
--  Motivo: recalcular as agregações de `solicitacao` (44k+ linhas) a cada
--  navegação era o gargalo de performance (~0,9s/página). Aqui materializamos
--  as agregações pesadas (que só mudam na importação) e mantemos a parte de
--  `visita` ao vivo, para `dias_sem_visita` continuar exato sem refresh diário.
--
--  A função refresh_analytics() é chamada pela server action de importação
--  ao final de cada import (app/(app)/importar/actions.ts).
-- =============================================================

-- 1) Agregação pesada de solicitacao por médico -> materialized view
create materialized view if not exists mv_medico_volume as
  select m.id as medico_id,
         coalesce(sum(s.quantidade), 0) as total_exames,
         round(coalesce(sum(s.quantidade), 0)
               / nullif(count(distinct s.competencia), 0)::numeric, 0) as media_mes
  from medico m
  left join solicitacao s on s.medico_id = m.id
  group by m.id;
create unique index if not exists mv_medico_volume_pk on mv_medico_volume (medico_id);

-- 2) v_medico_resumo volta a ser VIEW (mesma interface): MV + visita ao vivo
drop view if exists v_medico_resumo;
create view v_medico_resumo as
  select m.id as medico_id, m.nome, m.especialidade_id, m.responsavel_id, m.classe,
         mv.total_exames, mv.media_mes,
         (select vi.data from visita vi where vi.medico_id = m.id
            order by vi.data desc limit 1) as ultima_visita,
         (current_date - (select vi.data from visita vi where vi.medico_id = m.id
            order by vi.data desc limit 1)) as dias_sem_visita
  from medico m
  join mv_medico_volume mv on mv.medico_id = m.id;

-- 3) Demais views pesadas (só dependem de solicitacao) -> materialized
drop view if exists v_medico_convenio_principal;
create materialized view v_medico_convenio_principal as
  with por_conv as (
    select s.medico_id, c.sigla as convenio, sum(s.quantidade) as qtd
    from solicitacao s join convenio c on c.id = s.convenio_id
    group by s.medico_id, c.sigla),
  tot as (select medico_id, sum(qtd) as total from por_conv group by medico_id),
  ranked as (
    select p.medico_id, p.convenio, p.qtd, t.total,
           row_number() over (partition by p.medico_id order by p.qtd desc) as rn
    from por_conv p join tot t using (medico_id))
  select medico_id, convenio, round(100.0 * qtd / nullif(total, 0))::int as pct
  from ranked where rn = 1;
create unique index on v_medico_convenio_principal (medico_id);

drop view if exists v_medico_volume_mes;
create materialized view v_medico_volume_mes as
  select medico_id, competencia, sum(quantidade)::int as quantidade
  from solicitacao group by medico_id, competencia;
create unique index on v_medico_volume_mes (medico_id, competencia);

drop view if exists v_ranking_exame_medico;
create materialized view v_ranking_exame_medico as
  select m.id as medico_id, m.nome as medico, e.id as exame_id, e.descricao as exame,
         sum(s.quantidade) as total
  from solicitacao s
  join medico m on m.id = s.medico_id
  join exame e on e.id = s.exame_id
  group by m.id, m.nome, e.id, e.descricao;
create unique index on v_ranking_exame_medico (medico_id, exame_id);

-- 4) Permissões de leitura para usuários logados
grant select on v_medico_resumo, v_medico_convenio_principal,
                v_medico_volume_mes, v_ranking_exame_medico to authenticated;

-- 5) Função que o app chama após cada importação (atualiza as MVs)
create or replace function refresh_analytics() returns void
  language plpgsql security definer set search_path = public as $$
begin
  refresh materialized view mv_medico_volume;
  refresh materialized view v_medico_convenio_principal;
  refresh materialized view v_medico_volume_mes;
  refresh materialized view v_ranking_exame_medico;
end; $$;
grant execute on function refresh_analytics() to authenticated, service_role;

-- 6) PostgREST recarrega o schema
notify pgrst, 'reload schema';
