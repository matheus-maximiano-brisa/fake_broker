## 1. Projeto server

- [x] 1.1 Criar `server/package.json` (scripts `dev` com `tsx watch`, `build`, `start`, `lint`, `format`) e `tsconfig.json`
- [x] 1.2 Instalar dependencias: `express`, `better-sqlite3`, `zod`, `dotenv`; dev: `typescript`, `tsx`, `@types/*`, ESLint, Prettier
- [x] 1.3 Replicar Husky + Commitlint conforme `web/`
- [x] 1.4 Criar `.env.example` (PORT, DB_PATH, WEBHOOK_URL, WEBHOOK_SECRET, FAKE_TOKEN) e `.gitignore` (db, .env)

## 2. Configuracao e banco

- [x] 2.1 Implementar `src/config/env.ts` com validacao Zod e padroes
- [x] 2.2 Implementar `src/db/connection.ts` (better-sqlite3, `foreign_keys = ON`)
- [x] 2.3 Escrever `src/db/schema.sql` completo (6 tabelas, UNIQUEs, CHECKs de enum, ON DELETE CASCADE)
- [x] 2.4 Executar o DDL no boot e fazer o seed de `settings` somente se ausente

## 3. Compartilhado

- [x] 3.1 Implementar `shared/errors.ts` (`AppError`) e `http/middlewares/error-handler.ts`
- [x] 3.2 Implementar `http/middlewares/validate.ts` (Zod para body/query/params)
- [x] 3.3 Implementar `shared/phone.ts` (`normalizePhone`, `normalizeRawPhone`)
- [x] 3.4 Criar `services/contracts.ts` com tipos e portas conforme design

## 4. Aplicacao e extensao

- [x] 4.1 Implementar `app.ts` (json, `/health`, montagem de `/admin` e raiz Robbu, error-handler) e `main.ts`
- [x] 4.2 Criar `http/admin/index.ts` + stubs `contacts|templates|conversations|settings.routes.ts`
- [x] 4.3 Criar `http/robbu/index.ts` + stubs `login|message|redirect|finish.routes.ts`
- [x] 4.4 Criar stubs/arquivos vazios das pastas `repositories/`, `services/`, `schemas/` (com `.gitkeep`)

## 5. Verificacao

- [x] 5.1 `npm run build` e `npm run lint` sem erros
- [x] 5.2 Subir com `npm run dev`, validar `GET /health` e criacao do arquivo SQLite com 6 tabelas
- [x] 5.3 Escrever `server/README.md` com setup (< 10 min) e a regra de ownership de arquivos
