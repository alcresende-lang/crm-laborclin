# LABORCLIN · CRM Comercial — Plano passo a passo

**Objetivo do sistema:** fidelizar e acompanhar os médicos solicitantes do laboratório — ver quem pede mais exames, o que cada um deixa de pedir, agendar e acompanhar visitas, e garantir que nenhum retorno se perca.

**O motor (o loop que o sistema automatiza):**
importa a demanda (CSV) → ranqueia quem pede mais → mostra o que cada médico **não** pede mas os pares da especialidade pedem → agenda a visita com esse objetivo → registra reação e objeções → agenda o retorno → cobra o follow-up. Repetir.

**Como ler:** cada passo tem **[onde]** (Chat = peças que eu adianto aqui, já testadas / CC = Claude Code no Cursor, que monta e roda) e **✓ pronto quando**.

---

## FASE 0 — Ambiente e fundação
1. **Criar projeto no Supabase.** Anotar `Project URL`, `anon key` e `service_role key` (Settings → API). **[onde: você]**
2. **Rodar o `schema.sql`** no SQL Editor do Supabase (cola e executa). Ele cria tabelas, RLS, views e a função `oportunidades_medico`. **[você]** ✓ pronto quando: as tabelas aparecem em Table Editor e RLS está ativo.
3. **Criar o app Next.js no Cursor:** `npx create-next-app@latest` (TypeScript, App Router, Tailwind). **[CC]**
4. **Instalar deps:** `@supabase/ssr @supabase/supabase-js papaparse`. **[CC]**
5. **`.env.local`:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (esta só no server). **[você]**
6. **Clientes Supabase:** um browser client (anon) e um server client (`@supabase/ssr`), mais um admin client com service role só para rotas de servidor. **[CC]**
✓ Fim da fase: `next dev` sobe e conecta no Supabase sem erro.

## FASE 1 — Login e os dois papéis
7. **Ativar Auth e-mail/senha** no Supabase (Authentication → Providers). **[você]**
8. **Middleware de sessão** com `@supabase/ssr` (refresh de cookie em toda request). **[CC]**
9. **Criar o 1º usuário** (você) e, no SQL Editor, setar o papel: `update profile set role='admin' where id='<seu-uuid>';` — porque o trigger cria todo mundo como `consultor`. **[você]**
10. **Tela `/login`** + logout. **[CC]**
11. **Guard por papel:** layout que lê `profile.role`; rotas `/importar`, `/relatorios` e o painel de gestão só para `admin`. Confiar no RLS do banco — não reimplementar regra de acesso no client. **[CC]**
✓ pronto quando: admin entra e vê tudo; um consultor de teste entra e não acessa a importação.

## FASE 2 — Importação do CSV (destrava o dado real)
12. **Tela `/importar`** (admin): upload do arquivo + seletor de **competência** (mês de referência). **[CC]**
13. **Server action (service role)** que faz, nessa ordem: parse das 3 colunas pelo nome exato (`Sigla convênio`, `Nome médico`, `Descrição exame`) → normaliza o nome do médico → **upsert** em `convenio` (por sigla), `exame` (por descrição) e `medico` (por nome normalizado; novo entra com especialidade vazia) → **agrega** a contagem por (médico, exame, convênio) → cria `importacao` → **upsert idempotente** em `solicitacao` com `ON CONFLICT (medico, exame, convenio, competencia) DO UPDATE`. **[Chat: eu adianto essa peça pronta]**
14. **Importar os 5 meses reais** (jan–mai), um por competência. **[você]** ✓ pronto quando: reimportar o mesmo mês não duplica nada e o total bate (~118.801 linhas de exame, 1.062 médicos, 567 exames, 32 convênios).
✓ Fim da fase: o banco tem demanda real e a importação mensal é repetível.

## FASE 3 — Cadastro de médico + ESPECIALIDADE (a chave da comparação)
15. **Lista `/medicos`** com busca, filtro por classe/região/responsável, ordenável por volume. **[CC]**
16. **Ficha `/medicos/[id]`** (estrutura; os painéis entram nas fases seguintes). **[CC]**
17. **Edição `/medicos/[id]/editar`:** especialidade (**obrigatória** — é o que liga a comparação entre pares), contato, clínica, endereço/região, classe (A/B/C), consultor responsável, observações. **[CC]**
18. **Preencher especialidade dos médicos de maior volume primeiro** (não precisa dos 1.062 de uma vez; comece pelo topo do ranking, que é onde está a receita). Incluir também a **descrição dos convênios**. **[você, operacional]**
✓ pronto quando: dá pra abrir um médico, ver os dados e ele está com especialidade e responsável definidos.

## FASE 4 — Ranking exame × médico
19. **Tela `/ranking`:** heatmap top médicos × top exames (view `v_ranking_exame_medico`) + tabela da carteira ranqueada por volume (view `v_medico_resumo`), com filtro por especialidade. **[Chat: adianto as queries tipadas; CC monta a UI]**
✓ pronto quando: os números batem com a base e dá pra ver "quem pede o quê".

## FASE 5 — Oportunidades por especialidade (fidelização ativa)
20. **Painel "Oportunidades" na ficha do médico**, chamando `oportunidades_medico(id)`: lista os exames que os **pares da mesma especialidade** pedem bastante e este médico pede pouco/nada, ordenado por prioridade. É o que o consultor leva pra **apresentar/oferecer** na visita. **[Chat: query pronta; CC integra]**
21. **Botão "agendar visita com este objetivo"** que já leva o exame-alvo pra criação da visita. **[CC]**
✓ pronto quando: dois clínicos gerais mostram gaps coerentes (um pede X, o outro não → aparece como oportunidade no que não pede).

## FASE 6 — Visitas, agendamento de retorno e objeções (acompanhamento)
22. **Registrar visita** (na ficha): data, consultor, o que foi apresentado, reação do médico, próximo passo. **[CC]**
23. **Ao salvar a visita, criar o follow-up** (agendamento de retorno): data prevista + objetivo + responsável. *Este é o ponto onde a visitação morre sem CRM — torná-lo automático é o coração do sistema.* **[CC]**
24. **Demandas & objeções** na ficha: registrar ("precisa de Vitamina D em 24h", "reclamou do prazo do TSH") com status aberta/resolvida; elas reaparecem antes da próxima visita. **[CC]**
25. **Tela `/operacao`:** fila de follow-up (pendentes ordenados por data, **vencidos em vermelho**) + indicadores simples — visitas na semana, médicos ativos na carteira, sem visita há +30 e +60 dias. **[CC]**
✓ pronto quando: registrar uma visita gera um retorno que aparece na fila e cobra o consultor.

## FASE 7 — Painel de gestão (visão do admin)
26. **Dashboard admin:** KPIs (exames atribuídos/mês, visitas, cobertura da carteira A, conversão), alertas (médico A esfriando, queda de volume, sem visita), e tendência demanda × visitas. **[CC]**
✓ pronto quando: o Álvaro abre e entende a saúde da operação num relance.

## FASE 8 — Deploy e rotina
27. **Deploy na Vercel** com as env vars; Supabase já está em produção. **[você/CC]**
28. **Rotina mensal:** admin importa o CSV do mês novo (a competência sobrescreve, não duplica). **[operacional]**
29. **Cadastro contínuo:** consultores preenchendo especialidade/dados dos médicos conforme visitam — a base fica mais rica e a comparação por especialidade fica mais precisa. **[operacional]**

---

## Sequência de valor (se quiser ver resultado rápido)
0 → 1 → 2 (importa real) → 4 (ranking já impressiona com a base dele) → 3 (especialidades do topo) → 5 (oportunidades) → 6 (visitas+follow-up) → 7 → 8.
Dá pra mostrar algo forte pro Álvaro já no fim da Fase 4.

## Divisão Chat × Claude Code
- **Eu adianto aqui (testado):** a server action de importação CSV (Fase 2), as queries tipadas de ranking (Fase 4) e o acesso à função de oportunidades (Fase 5) — as partes que dependem de entender a sua base e que o Claude Code mais erraria no escuro.
- **Claude Code monta e roda:** scaffolding, auth, UI das telas, wiring e o loop de rodar-contra-o-Supabase-de-verdade.
