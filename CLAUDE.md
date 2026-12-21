# CLAUDE.md

Monorepo com pnpm workspaces, todo em TypeScript:

- `apps/web`: frontend em Next.js (App Router), porta 3000.
- `apps/api`: backend em NestJS (ESM), porta 3001.

Execute os comandos a partir da raiz, com os atalhos do `package.json` (`pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm test:api`, `pnpm test:api:e2e`, `pnpm test:web`, `pnpm test:web:e2e`). Para os demais, use `pnpm web <comando>` ou `pnpm api <comando>`. Use sempre pnpm, nunca npm ou yarn.

As versões de Next.js (16) e NestJS (12) são recentes. Antes de alterar um app:

- **Next.js:** leia o guia correspondente em `apps/web/node_modules/next/dist/docs/` e respeite os avisos de depreciação.
- **NestJS:** a documentação está indexada em https://docs.nestjs.com/llms.txt. Antes de adicionar uma biblioteca, verifique se há pacote oficial (`@nestjs/resilience`, `@nestjs/swagger` etc.). O projeto é só ESM: imports relativos terminam em `.js`, use `import.meta.dirname` no lugar de `__dirname`, e o Jest roda em ESM nativo, então importe `jest` de `@jest/globals`. Validação com Zod via `StandardSchemaValidationPipe`. Documente cada endpoint no Swagger, inclusive as respostas de erro.

## Domínio

Auditoria de medições de campo e faturas SAP contra contratos que mudam no tempo (desafio técnico, Trilha B). As decisões e suposições estão em `DECISIONS.md`.

Invariantes:

- As 5 tabelas de origem (schema `source`) são somente leitura. Todo processamento grava no schema `core`.
- Cálculo, saldo e vigência são código determinístico. A IA nunca calcula.
- Dinheiro usa `Decimal` (`decimal.js` no código, `numeric` no banco), nunca `number`.
- Preço e vigência são resolvidos por `dt_execucao_servico` (competência), nunca pela data de aprovação nem pela de emissão da NF.
- Datas `DD/MM/YYYY` da origem são convertidas sem hora e sem fuso.
- `ESTORNO` chega positivo na origem e é gravado negativo no core.
- A saída da IA nasce `PENDING_REVIEW` e só tem efeito após aprovação humana.
- A regional vem sempre do JWT, nunca do request. Toda consulta a contrato é filtrada por ela, e contrato de outra regional responde `404`.

Forma de trabalho:

- Se a especificação for ambígua, liste a suposição antes de codar e registre-a em `DECISIONS.md`.
- Não altere um teste para fazê-lo passar sem explicar o motivo.
- Registre em `PROMPTS.md` os prompts principais e os ajustes manuais, como o desafio exige.
- Ao terminar uma tarefa, rode lint e testes e mostre o resultado.

## Frontend (`apps/web`)

### Organização

- `src/app`: rotas, layouts e páginas. As seções que buscam dados ficam em `src/app/_sections`.
- `src/components`: componentes, em Atomic Design (abaixo).
- `src/hooks`: hooks de cliente (`use-*.ts`).
- `src/services`: acesso à API e sessão, só no servidor (`server-only`).
- `src/actions`: Server Actions, um arquivo por domínio.
- `src/types`: tipos compartilhados (representações da API, estado de formulário).
- `src/lib`: utilitários puros (`utils.ts` com o `cn`, formatação, rótulos, parser de SSE).

### shadcn/ui

- Use os componentes do shadcn/ui (`pnpm web dlx shadcn@latest add <nome>`). O `components.json` gera os arquivos em `components/atoms`: são os átomos do projeto.
- Antes de escrever um átomo, verifique se o shadcn já tem um. Para ajustar ao visual, edite o arquivo gerado (variantes com `cva`) em vez de sobrescrever classes em cada uso.
- Os primitivos do shadcn podem importar uns aos outros (o `Dialog` usa o `Button`); é a única exceção à regra de níveis abaixo.
- Não instale bibliotecas além das que o shadcn traz sem necessidade.

### Atomic Design

Componentes ficam em `src/components`, separados por nível:

- `atoms/`: elementos básicos e indivisíveis (botão, input, label).
- `molecules/`: combinações simples de átomos com um único propósito (campo com label e erro).
- `organisms/`: seções completas da interface (cabeçalho, formulário, listagem).
- `templates/`: estrutura e layout da página, sem dados reais.
- Páginas: são os `page.tsx` em `src/app`, que preenchem os templates com dados.

Um componente só importa de níveis abaixo do seu, ou do mesmo nível a partir de `molecules`. Antes de criar um componente, verifique se já existe um que atenda.

### Tailwind

- Estilize com classes utilitárias do Tailwind. Não use CSS Modules, CSS-in-JS nem `style` inline, exceto para valores calculados em tempo de execução.
- Defina os tokens de design (cores, fontes, espaçamentos) no `@theme` de `src/app/globals.css` e prefira-os a valores arbitrários como `bg-[#123456]`.
- Use as cores semânticas do shadcn (`primary`, `muted`, `destructive`, `border` etc.), que recebem a paleta do Figma no `:root`. Cores do domínio sem equivalente (`warning`, `success`, `clause`) ficam no `@theme`.
- Junte classes com `cn` de `@/lib/utils`, que conhece os tamanhos de texto do tema.

### Testes

- Todo componente precisa de um teste que cubra o seu uso essencial: o que ele renderiza e suas principais interações.
- O teste fica ao lado do componente (`button.tsx` e `button.test.tsx`) e é entregue junto com ele.
- Teste o comportamento visto pelo usuário, não detalhes de implementação.

## Backend (`apps/api`)

A API deve seguir os princípios REST:

- **Recursos:** URLs com substantivos no plural e em kebab-case, sem verbos (`/users`, `/users/:id/orders`; nunca `/getUsers`).
- **Métodos:** `GET` lê, sem efeitos colaterais; `POST` cria; `PUT` substitui; `PATCH` altera parcialmente; `DELETE` remove. `GET`, `PUT` e `DELETE` devem ser idempotentes.
- **Status de sucesso:** `200` com corpo, `201` ao criar (com o header `Location`), `204` sem corpo.
- **Status de erro:** `400` requisição inválida, `401` não autenticado, `403` sem permissão, `404` recurso inexistente, `409` conflito, `422` regra de negócio violada. Nunca responda `200` com um erro no corpo.
- **Stateless:** cada requisição traz tudo o que é necessário para processá-la. Não guarde sessão em memória no servidor.
- **Representação:** JSON, com formato consistente entre os recursos e o mesmo formato para todos os erros. Não exponha entidades do banco diretamente.
- **Coleções:** filtros, ordenação e paginação por query string (`/users?status=active&sort=name&page=2`).
- **Cache:** declare se as respostas de `GET` podem ser armazenadas, com `Cache-Control` e, quando fizer sentido, `ETag`.
- **Hipermídia:** inclua links para o próprio recurso e para os relacionados quando ajudarem o cliente a navegar pela API.

## Git

Os dois apps usam [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/):

```
<tipo>(<escopo>): <descrição>
```

- **Tipos:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- **Escopo:** `web` ou `api`. Omita quando a mudança for na raiz ou afetar os dois.
- **Mudança incompatível:** use `!` antes dos dois-pontos e explique em um rodapé `BREAKING CHANGE:`.
- Cada commit contém uma única mudança lógica.

Exemplos:

```
feat(web): adiciona componente de botão
fix(api): retorna 404 quando o usuário não existe
chore: atualiza dependências do workspace
```
