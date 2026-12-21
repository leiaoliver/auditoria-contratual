# Decisões de arquitetura

Decisões que tomei no desafio de Auditoria Contratual (Trilha B), com o motivo de cada uma e o que deixei de fora.

## 1. Escopo

A Trilha B pede exceções, memória de cálculo e a versão vigente na competência, e nada disso existe sem um núcleo que resolva vigência, preço da LPU e saldo na data de execução. O núcleo entra só até onde o cockpit precisa. Ficaram de fora cache distribuído e filas; em produção, a extração rodaria em fila com DLQ, fora da requisição.

## 2. Origem e domínio

As cinco tabelas de origem ficam no schema `source`, sem escrita. O schema `core` é alimentado por uma ingestão idempotente. Como a origem sobrescreve `dt_prorrogacao_fim` e guarda aditivos em colunas fixas, um upsert apagaria o histórico: cada ingestão grava um snapshot com hash, e a diferença entre snapshots vira evento. Nas faturas, o mesmo `nr_doc_miro` tem vários lançamentos sem número de linha; a chave é o hash das colunas mais um ordinal entre linhas idênticas (limitação: duas linhas idênticas não se distinguem).

## 3. Datas e dinheiro

O PDF só cita `DD/MM/YYYY` em `tb_contratos_mestre`; nas demais tabelas considerei `DATE`. Datas são tratadas sem hora e sem fuso e lidas como texto, porque o `Date` do JavaScript desloca o dia conforme o fuso. Dinheiro usa `numeric` e `decimal.js`. O estorno é gravado negativo, para somar movimentos sem tratar o tipo.

## 4. Resolução temporal

Preço e vigência são resolvidos pela data de execução do serviço, nunca pela aprovação nem pela emissão da nota. O resolvedor é uma função pura (contrato, eventos aprovados, data). Onde o PDF não é explícito:

- Dois preços válidos na mesma data: vale o de maior `nr_aditivo_origem`; em empate, o de início mais recente.
- Prorrogação estende a vigência sem alterar o teto; vale a registrada por último.
- Execução durante suspensão ou após a data de corte gera exceção; o executado até o corte pode ser faturado depois dele.

## 5. Teto e saldo

Teto é o valor inicial mais os aditivos; `vl_saldo_calculado` serve só para conciliação. O saldo é consumido pela fatura líquida de estornos numa transação com `SELECT ... FOR UPDATE` na linha do contrato, validada com 20 lançamentos paralelos. A fatura não tem item de serviço: sem boletim fica "aguardando boletim" e vira exceção após 30 dias, apontando um boletim sem fatura de mesma quantidade como provável par. Estorno sem fatura gera exceção própria.

## 6. Regras por categoria

Regras gerais rodam para todo contrato; regras de categoria são registradas por `cd_categoria`, sem alterar o núcleo. Cada regra devolve esperado, cobrado, diferença, passos e o evento que a fundamenta: esse retorno é a memória de cálculo exibida no cockpit. Exemplo: deflator de SLA da limpeza, proporcional abaixo de 98% (`valor × SLA / 98`), porque o PDF não define faixas.

## 7. IA com aprovação humana

A IA não calcula: extrai eventos, redige a minuta e responde perguntas. Suspensões e cortes só existem em texto livre, então a extração propõe eventos `PENDING_REVIEW` e o resolvedor só considera os aprovados. Eventos de colunas da origem nascem aprovados. A saída é validada por schema, o trecho literal precisa existir no documento e evento que repete um já registrado é descartado, para não dobrar o teto.

O documento só é reprocessado quando muda o hash, a versão do prompt ou o modelo. Há timeout, retry com backoff só para erro transitório e circuit breaker; erro local sobe direto. O provedor é mock (5 a 6 s) ou Gemini via Vertex AI, por variável de ambiente.

## 8. Isolamento entre regionais

A regional vem do JWT. A permissão é declarada uma vez com CASL e aplicada no guard e no filtro da consulta; um teste remove o guard e confirma que o filtro bloqueia sozinho. Outra regional responde `404`, para não confirmar que o recurso existe. No Q&A, o contexto da IA é montado depois da checagem. Papéis: AUDITOR (decide) e VIEWER (consulta). Como o PDF não pede identidade, `POST /sessions` troca credenciais do seed por um JWT; em produção viria do provedor de identidade.

## 9. Cockpit e streaming

O Next é o BFF: o JWT fica em cookie `httpOnly`, as páginas buscam dados em Server Components e as mutações são Server Actions. Só minuta e Q&A passam por route handlers, que repassam o SSE e o cancelamento. Cálculo, cláusula e linha do tempo chegam prontos; a minuta carrega num painel isolado, e "Aprovar e Notificar" só libera quando ela termina. Rejeitar exige motivo de lista fechada e comentário, para medir falsos positivos por regra.

Em relação ao Figma: a regional é só exibida, a linha do tempo mostra as versões calculadas pela API (pendentes à parte), a fila abre nas exceções abertas e não há glosa fixa de 5%.

## 10. API

REST com erros em Problem Details (RFC 9457). `GET` com `private, no-cache` e ETag. O Swagger é gerado dos mesmos schemas Zod que tipam os serviços. A decisão é `POST /exceptions/:id/decisions` (a segunda responde `409`); a revisão de evento é `PATCH /contract-events/:id` e reaudita o contrato. Minuta e Q&A usam SSE, com permissão checada antes do primeiro byte e falha da IA virando evento `error`. O `:id` de `/contracts/:id/ask` é o `cd_contrato`, o identificador do contrato na origem.

## 11. Ferramentas

Prisma pelas migrações e pelo controle de transação. Jest em ESM nativo, porque o NestJS 12 é só ESM. Os testes de integração usam um banco próprio, recriado por arquivo, e conferem o conjunto exato de exceções do seed. shadcn/ui sobre Radix, com a paleta do Figma nas variáveis do tema.

## 12. Em aberto

- Validar com o negócio a fórmula do SLA e os 30 dias de tolerância.
- Ampliar a avaliação da extração com o Gemini real além dos 7 documentos do seed.
