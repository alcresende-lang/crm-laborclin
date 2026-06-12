# LABORCLIN · CRM Comercial

CRM de visitação médica do laboratório: ranqueia médicos solicitantes, mostra o
que cada um deixa de pedir vs. os pares da especialidade, agenda visitas com
objetivo e cobra os follow-ups.

**Stack:** Next.js (App Router) + TypeScript + Tailwind + Supabase
(`@supabase/ssr`) + papaparse. Identidade: cyan `#1AA6DE`, ink `#0B2230`, fundo
`#F4F8FB`.

## Telas

| Rota | Quem | O quê |
|------|------|-------|
| `/login` | público | e-mail + senha (Supabase) |
| `/` | autenticado | início |
| `/ranking` | autenticado | heatmap exame × médico + carteira por volume |
| `/medicos`, `/medicos/[id]` | autenticado | lista, ficha, Oportunidades, visitas, follow-up, demandas |
| `/medicos/[id]/editar` | dono/admin | cadastro (especialidade obrigatória) |
| `/operacao` | autenticado | fila de follow-up + indicadores |
| `/gestao` | **admin** | dashboard de gestão |
| `/importar` | **admin** | importação de CSV por competência |

Acesso é decidido pelo **RLS do Supabase** (não há regra de acesso a dados no
client). Papéis: `admin` e `consultor` (`profile.role`).

## Setup local

1. **Pré-requisitos no Supabase** (uma vez):
   - Rodar o `schema.sql` no SQL Editor.
   - Authentication → Providers → habilitar **Email**.
   - Criar seu usuário e promovê-lo: `update profile set role='admin' where id='<uuid>';`
2. **Env:** `cp .env.local.example .env.local` e preencher:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` — **só no server**, nunca prefixar com `NEXT_PUBLIC_`.
3. `npm install && npm run dev` → http://localhost:3000

## Deploy na Vercel

1. Importar o repositório na Vercel (framework Next.js é autodetectado).
2. **Environment Variables** — adicionar as três do `.env.local`. A
   `SUPABASE_SERVICE_ROLE_KEY` fica como variável de servidor (sem `NEXT_PUBLIC_`),
   então não vaza para o browser.
3. Deploy. O Supabase já está em produção; não há migration no deploy.

> ⚠️ **Importação de CSV em produção.** Server actions na Vercel têm limite de
> **~4,5 MB no corpo da request** (limite de plataforma, que o `bodySizeLimit`
> do `next.config` **não** contorna). O CSV mensal real (~118 mil linhas) passa
> disso, então a importação **direto no app publicado falharia**.
>
> **Rotina recomendada:** rodar a importação **localmente** (`npm run dev` na
> máquina do admin, com o `.env.local` apontando para o **mesmo** Supabase de
> produção). É uma tarefa de admin uma vez por mês e não tem o limite de corpo.
> O app publicado serve para todo o resto (ranking, fichas, visitas, operação,
> gestão).
>
> Se preferir importar pelo app publicado, dá para refatorar a importação para
> **parsear o CSV no browser** (papaparse já é dependência) e enviar só os dados
> agregados em lotes — me peça que eu faço.

## Rotina mensal (operacional)

1. Admin abre `/importar`, escolhe a **competência** (mês) e sobe o CSV.
2. A gravação é **idempotente**: reimportar a mesma competência **sobrescreve**
   as quantidades, nunca duplica (`ON CONFLICT (medico, exame, convenio,
   competencia) DO UPDATE`). Convênios e especialidades preenchidos à mão **não**
   são sobrescritos.
3. Consultores seguem preenchendo **especialidade** e dados dos médicos do topo
   do ranking — quanto mais especialidades preenchidas, mais precisa fica a
   comparação por pares (painel Oportunidades).

## SQL opcional (rodar no Supabase só se precisar)

**Se ranking / oportunidades vierem vazios mesmo com dados importados** — pode
faltar permissão de leitura nas views/função para usuários autenticados:

```sql
grant select on v_ranking_exame_medico, v_medico_resumo, v_benchmark_esp_exame
  to authenticated;
grant execute on function oportunidades_medico(uuid) to authenticated;
```

**Para ativar o alerta "queda de volume por médico" na Gestão** — o schema atual
não tem uma view de volume por médico × mês. Se quiser o alerta, rode a view
abaixo e me peça para ligá-la na `/gestao`:

```sql
create or replace view v_medico_mes as
  select medico_id, competencia, sum(quantidade) as total
  from solicitacao
  group by medico_id, competencia;
grant select on v_medico_mes to authenticated;
```
