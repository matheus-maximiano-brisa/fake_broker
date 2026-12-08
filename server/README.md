# fake_broker server

Simulador da API Robbu (Express + TypeScript + SQLite via `better-sqlite3`).

## Setup (< 10 min)

Requisitos: Node 20+ (testado com 24).

```bash
cd server
npm install
cp .env.example .env   # ajuste se necessario
npm run dev            # http://localhost:8080
curl localhost:8080/health
```

Variaveis (`.env`): `PORT` (8080), `DB_PATH` (arquivo SQLite, criado no boot), `WEBHOOK_URL`, `WEBHOOK_SECRET`
(seed inicial de `settings`, nunca sobrescreve valor ja salvo) e `FAKE_TOKEN` (obrigatorio, nao vazio).

Scripts: `dev` (tsx watch), `build`, `start`, `lint`, `format`.

## Estrutura

```
src/
  config/env.ts          validacao Zod do ambiente
  db/                    connection.ts + schema.sql (DDL completo e idempotente)
  shared/                errors.ts (AppError), phone.ts
  http/middlewares/      error-handler, validate (Zod)
  http/admin/            index.ts + contacts|templates|conversations|settings.routes.ts
  http/robbu/            index.ts + login|message|redirect|finish.routes.ts
  services/contracts.ts  tipos e portas entre modulos
  repositories/ services/ schemas/   preenchidos pelas changes de modulo
```

## Regra de ownership de arquivos

- Arquivos **congelados** (nao editar fora da change `server-foundation`): `src/app.ts`,
  `src/http/admin/index.ts`, `src/http/robbu/index.ts`, `src/db/schema.sql`, `src/services/contracts.ts`.
- Cada modulo apenas **preenche o conteudo do seu proprio** `*.routes.ts` (cada stub exporta `router`) e cria
  seus proprios arquivos em `repositories/`, `services/`, `schemas/`.
- `contracts.ts` aceita apenas adicoes (nunca remover/renomear). Mudanca de schema exige change propria.
- Erros: lance `AppError(code, status, message)`; o `error-handler` responde `{ error: { code, message } }`.
