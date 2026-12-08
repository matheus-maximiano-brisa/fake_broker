## Why

O backend `server/` ainda e um diretorio vazio. Todos os modulos (templates, contatos/conversas, webhook, API Robbu) dependem de um esqueleto comum: bootstrap Express, banco SQLite, tratamento de erros, normalizacao de telefone e contratos entre servicos. Esta change entrega essa base **uma unica vez** e congela os pontos de integracao para que as demais changes sejam construidas em paralelo sem conflito de arquivos.

## What Changes

- Criar o projeto `server/` (Node LTS, Express, TypeScript, `tsx watch`, ESLint + Prettier, Husky/Commitlint replicados do `web/`).
- Criar `config/env.ts` (PORT, DB_PATH, WEBHOOK_URL, WEBHOOK_SECRET, FAKE_TOKEN) e `.env.example`.
- Criar `db/connection.ts` (`better-sqlite3`) e `db/schema.sql` **completo e idempotente** com as 6 tabelas do Techspec 6.7 (`contacts`, `conversations`, `protocols`, `messages`, `templates`, `settings`).
- Criar middlewares `error-handler` e `validate` (Zod), `AppError(code, status)` e `shared/phone.ts`.
- Criar `app.ts`/`main.ts` montando `/admin` e a raiz Robbu a partir de **routers-stub com caminhos fixos**, que cada change de modulo apenas preenche.
- Publicar `services/contracts.ts` (somente tipos/portas) usado entre modulos.
- Registrar `GET /health`.

## Capabilities

### New Capabilities
- `server-bootstrap`: aplicacao Express, configuracao por ambiente, banco SQLite com DDL idempotente, tratamento de erros padronizado, montagem de rotas por stubs.
- `phone-normalization`: normalizacao de telefone para digitos E.164 BR (`normalizePhone`, `normalizeRawPhone`).

### Modified Capabilities

## Impact

- Novo diretorio `server/` (package.json, tsconfig, src/**).
- Nenhuma dependencia de outras changes; **todas as demais changes do servidor dependem desta**.
- Arquivos "congelados" por esta change (outras changes so preenchem o conteudo dos stubs): `app.ts`, `http/admin/index.ts`, `http/robbu/index.ts`, `db/schema.sql`, `services/contracts.ts`.
