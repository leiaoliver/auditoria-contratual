# CLAUDE.md

Monorepo com pnpm workspaces, todo em TypeScript:

- `apps/web`: frontend em Next.js (App Router), porta 3000.
- `apps/api`: backend em NestJS (ESM), porta 3001.

Execute os comandos a partir da raiz, com os atalhos do `package.json` (`pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm test:api`). Para os demais, use `pnpm web <comando>` ou `pnpm api <comando>`. Use sempre pnpm, nunca npm ou yarn.

Antes de alterar um app, leia o `AGENTS.md` dele: as versões de Next.js e NestJS têm mudanças recentes.

## Frontend (`apps/web`)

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
