# Auditoria Contratual

Plataforma que audita medições de campo e faturas SAP contra contratos corporativos que mudam ao longo do tempo (aditivos de preço, prorrogações, suspensões, encerramentos e estornos).

Desafio técnico, Trilha B (Full Stack Pleno). As decisões de arquitetura e as suposições sobre o que o PDF não define estão em [DECISIONS.md](DECISIONS.md); os prompts utilizados estão em [PROMPTS.md](PROMPTS.md).

## O que foi entregue

- **BFF seguro e multi-tenant (NestJS):** listagem de exceções, linha do tempo jurídica do contrato, decisão humana e assistente Q&A em `/contracts/:code/ask`. A regional vem do JWT e é aplicada no guard (CASL) e no filtro da consulta; contrato de outra regional responde `404`.
- **Cockpit de auditoria (Next.js):** linha do tempo que destaca a versão vigente na competência, workspace lado a lado (memória de cálculo, cláusula literal e minuta gerada por IA), minuta em streaming (mock com 5 a 6 s) sem atrasar os dados financeiros, e rejeição com motivo e comentário.
- **Núcleo determinístico:** ingestão idempotente das 5 tabelas de origem, resolução de preço e vigência pela data de execução, saldo com lock de linha e regras por categoria. A IA só propõe eventos, que dependem de aprovação humana.

## Arquitetura em resumo

- **Origem intocada:** as 5 tabelas ficam no schema `source`, só leitura. O schema `core` guarda snapshots com hash, e a diferença entre snapshots vira evento contratual, preservando o histórico que a origem sobrescreve.
- **Resolução temporal pura:** uma função sem banco e sem relógio recebe contrato, eventos aprovados e data de execução, e devolve preço, vigência e situação. É testada no dia anterior, no dia exato e no dia seguinte de cada mudança.
- **Motor de regras com Strategy:** regras gerais para todo contrato e regras registradas por `cd_categoria`. Uma categoria nova é um arquivo e um registro, sem tocar no núcleo. O retorno de cada regra é a própria memória de cálculo do cockpit.
- **Saldo consistente:** `numeric` + `decimal.js`, consumo em transação com `SELECT ... FOR UPDATE`, provado com 20 lançamentos paralelos contra PostgreSQL real.
- **IA governada:** a IA nunca calcula. Extração com schema validado, trecho literal conferido no documento, cache por hash + versão do prompt + modelo, timeout, retry só em erro transitório e circuit breaker. Todo evento extraído nasce `PENDING_REVIEW`.
- **Isolamento em duas camadas:** a regra CASL gera o guard e o filtro da consulta; mesmo sem o guard, o filtro bloqueia.
- **Next como BFF:** JWT em cookie `httpOnly`, dados em Server Components, mutações em Server Actions e SSE repassado por route handlers com cancelamento.

## Stack

- `apps/api`: NestJS 12 (ESM), Prisma, PostgreSQL, Jest e Swagger. Porta 3001.
- `apps/web`: Next.js 16 (App Router), Tailwind 4 e Playwright. Porta 3000.
- IA: Gemini (Vertex AI) ou mock, conforme a variável `AI_PROVIDER`.

## Pré-requisitos

- Node.js 24
- pnpm 9.15.9 (`corepack enable`)
- Docker, para o PostgreSQL

## Como executar

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose up -d          # sobe o PostgreSQL 18
pnpm api db:source            # cria as 5 tabelas de origem (schema source)
pnpm api db:migrate           # cria o modelo de domínio (schema core)
pnpm api db:seed              # carrega os dados de exemplo e os usuários de teste
pnpm api process              # ingere a origem, extrai eventos dos documentos e audita
```

Depois suba o backend e o frontend, cada um no seu terminal, a partir da raiz:

```bash
pnpm dev:api                  # terminal 1: API NestJS em http://localhost:3001
pnpm dev:web                  # terminal 2: cockpit Next.js em http://localhost:3000
```

Suba a API primeiro: o cockpit chama a API a cada página. Para subir os dois num terminal só, use `pnpm dev`.

`pnpm api process` aceita uma data de referência (`pnpm api process 2026-12-21`); sem ela, usa a data de hoje. Pode ser executado quantas vezes for preciso: nada é duplicado e a IA não é chamada de novo para o mesmo documento.

Acesse http://localhost:3000 e entre com um dos [usuários de teste](#usuários-de-teste). A documentação da API (Swagger) fica em http://localhost:3001/docs, e o documento OpenAPI em http://localhost:3001/docs-json.

### Variáveis de ambiente

Ficam em `apps/api/.env` e `apps/web/.env`; os `.env.example` trazem os valores de desenvolvimento. O web só precisa de `API_URL` (padrão `http://localhost:3001`): o navegador nunca chama a API diretamente.

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | Conexão com o PostgreSQL |
| `JWT_SECRET` | Segredo para assinar os tokens, com pelo menos 32 caracteres |
| `AI_PROVIDER` | `mock` (padrão, simula 5–6s de latência) ou `gemini` |
| `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_LOCATION` | Projeto e região do Vertex AI (padrão `global`), só com `AI_PROVIDER=gemini`. A credencial vem de `gcloud auth application-default login` |
| `GEMINI_MODEL` | Modelo (padrão `gemini-3.8-flash`) |
| `GEMINI_API_KEY` | Alternativa ao Vertex AI (Gemini API), só com `AI_PROVIDER=gemini` |
| `SLA_TARGET_PCT` | Meta de SLA da categoria limpeza (padrão 98) |
| `BULLETIN_TOLERANCE_DAYS` | Dias que uma fatura pode esperar pelo boletim (padrão 30) |

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm dev:api` | Sobe só a API, em modo de desenvolvimento (porta 3001) |
| `pnpm dev:web` | Sobe só o cockpit, em modo de desenvolvimento (porta 3000) |
| `pnpm dev` | Sobe api e web juntos, num terminal só |
| `pnpm build` | Compila os dois apps |
| `pnpm lint` | Roda o lint dos dois apps |
| `pnpm test:api` | Testes unitários da API |
| `pnpm test:api:e2e` | Testes e2e e de integração da API, no banco `auditoria_test` |
| `pnpm test:web` | Testes dos componentes do cockpit (Jest + Testing Library) |
| `pnpm test:web:e2e` | Testes do cockpit no navegador (Playwright), contra a API no banco `auditoria_test` |
| `pnpm web <comando>` / `pnpm api <comando>` | Roda um script de um dos apps |

## Testes de integração

Os testes e2e usam um banco separado, que é limpo e recarregado no início de cada arquivo de teste. O `seed-scenarios.e2e-spec.ts` confere, contrato a contrato, as exceções que o seed deve gerar. Crie o banco uma vez:

```bash
docker compose exec postgres createdb -U auditoria auditoria_test
DATABASE_URL=postgresql://auditoria:auditoria@localhost:5432/auditoria_test pnpm api db:source
DATABASE_URL=postgresql://auditoria:auditoria@localhost:5432/auditoria_test pnpm api exec prisma migrate deploy
```

Os testes do cockpit (`pnpm test:web:e2e`) usam o mesmo banco. O setup limpa o core, aplica o seed e processa a origem com a IA simulada (5,5 s de latência). Depois sobe a API na porta 3101 e o web na 3100, para não colidir com o `pnpm dev`. Na primeira vez, instale o navegador:

```bash
pnpm web exec playwright install chromium
```

## Usuários de teste

Criados pelo `pnpm api db:seed`, todos com a senha `senha123`. O token sai de `POST /sessions` (no Swagger, use o botão **Authorize**).

| E-mail | Papel | Regional |
|---|---|---|
| `auditora.sul@auditoria.local` | AUDITOR | SUL |
| `leitor.sul@auditoria.local` | VIEWER | SUL |
| `auditor.nordeste@auditoria.local` | AUDITOR | NORDESTE |

## Endpoints

| Método e caminho | O que faz |
|---|---|
| `POST /sessions` | Troca e-mail e senha por um token |
| `GET /contracts` | Contratos da regional do usuário |
| `GET /contracts/:code` | Contrato com saldo atual |
| `GET /contracts/:code/timeline?competencia=` | Linha do tempo jurídica, com a versão vigente na competência |
| `POST /contracts/:code/ask` | Perguntas sobre o contrato (streaming SSE) |
| `GET /exceptions` | Exceções, com filtros, ordenação e paginação |
| `GET /exceptions/:id` | Workspace: memória de cálculo, cláusula literal e decisões |
| `GET /exceptions/:id/notification-draft` | Minuta gerada por IA (streaming SSE) |
| `POST /exceptions/:id/decisions` | Decisão humana (só AUDITOR) |
| `GET /contract-events` | Eventos contratuais, incluindo a fila de revisão |
| `PATCH /contract-events/:id` | Aprova ou rejeita um evento proposto pela IA (só AUDITOR) |
