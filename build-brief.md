# LABORCLIN · CRM Comercial — brief de implementação (Cursor / Claude Code)

Construir sobre o `schema.sql` já pronto (rodar primeiro no SQL Editor do Supabase).
**Escopo fechado. Não criar tabelas, telas ou libs fora do que está aqui.**

## Stack
- Next.js (App Router) + TypeScript
- Supabase (`@supabase/ssr` para auth no server) — Postgres já modelado
- Tailwind. Identidade visual: cyan `#1AA6DE`, ink `#0B2230`, fundo `#F4F8FB`
- `papaparse` só para o parse do CSV

## Auth & papéis (só dois)
- `admin`: vê e edita tudo, é quem importa o CSV
- `consultor`: lê a base inteira (ranking e comparação por especialidade dependem disso),
  mas só escreve na própria carteira (visitas, follow-ups, cadastro de médico onde `responsavel_id = auth.uid()`)
- Papel vem de `profile.role`. RLS já está no schema — **não** reimplementar regra de acesso no client; confiar no RLS.

## Telas
1. **/login** — e-mail+senha Supabase.
2. **/importar** (admin) — upload do CSV + seletor de competência (mês). Algoritmo abaixo.
3. **/ranking** — heatmap exame × médico (`v_ranking_exame_medico`) + carteira ranqueada (`v_medico_resumo`). Filtro por especialidade.
4. **/medicos** + **/medicos/[id]** — lista e ficha. Ficha mostra: demanda real (solicitacao por mês), exames que mais pede, convênio principal, registro de visitas, follow-up agendado em destaque, demandas/objeções, e o painel **Oportunidades** (`oportunidades_medico(id)`).
5. **/medicos/[id]/editar** — cadastro: aqui é onde se preenche **especialidade à mão** (campo obrigatório p/ ativar a comparação).
6. **/operacao** — indicadores (visitas/semana, médicos ativos, sem visita +30/+60d) + **fila de follow-up** (`follow_up` pendentes ordenados por `data_prevista`, vencidos em vermelho).

## Importação CSV (idempotente) — server action, service role
Colunas do arquivo (nomes exatos, podem vir junto de outras 40): `Sigla convênio`, `Nome médico`, `Descrição exame`.
1. Admin escolhe a **competência** (mês) e sobe o arquivo.
2. Parse com papaparse. Normalizar nome do médico (`lower` + sem acento) p/ dedupe.
3. Upsert em `convenio` (por `sigla`), `exame` (por `descricao`), `medico` (por `nome_norm`). Médico novo entra com `especialidade_id = null`.
4. **Agregar contagem** por (médico, exame, convênio) dentro do arquivo.
5. Criar registro em `importacao` (com a competência) e upsert em `solicitacao`:
   `ON CONFLICT (medico_id, exame_id, convenio_id, competencia) DO UPDATE SET quantidade = excluded.quantidade, importacao_id = excluded.importacao_id`.
   → reimportar o mesmo mês **sobrescreve**, nunca duplica.
6. Rodar como **service role** (ignora RLS). Nunca expor a service key no client.

## Feature "oportunidade por especialidade" (o ponto central)
Já está pronta no banco como `oportunidades_medico(p_medico uuid)`. Para cada médico, ela lista os exames que os **pares da mesma especialidade** pedem bastante e ele pede pouco/nada (score = gap × penetração). É isso que o consultor leva pra apresentar na visita. **Só funciona com a especialidade preenchida** — por isso o campo é obrigatório no cadastro.

## Env
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (só no server, p/ a importação).

## Ordem de implementação
1. Rodar `schema.sql` no Supabase. 2. Auth + middleware de sessão + guard por `role`.
3. Importação CSV (destrava todo o resto com dado real). 4. Ranking. 5. Ficha + oportunidades. 6. Operação/follow-up.
