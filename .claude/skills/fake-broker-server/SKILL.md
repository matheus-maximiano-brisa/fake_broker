---
name: fake-broker-server
description: Padrões de implementação do backend do fake_broker (Express 5 + TypeScript + SQLite better-sqlite3 + Zod) em server/. Ler antes de criar ou alterar rotas, schemas, services, repositories, erros ou DDL no server, para seguir a arquitetura em camadas e as regras de ownership.
---

# fake_broker — padrões do server

Leia antes: **fake-broker-projeto** (ownership) e **fake-broker-dominio** (regras).

## Arquitetura em camadas

```
http/<superficie>/*.routes.ts  →  services/*.service.ts  →  repositories/*.repository.ts  →  SQLite
        ↑ validate(Zod, schemas/*.schema.ts)                      (db/connection.ts)
```

- `src/app.ts` monta `/admin` (adminRouter) e `/` (robbuRouter), depois o `errorHandler`. **Congelado.**
- `http/admin/index.ts` e `http/robbu/index.ts` apenas registram os routers (`contacts|templates|conversations|settings|media` e `login|message|redirect|finish|files`). **Congelados.** Rota nova de um módulo existente vai no `*.routes.ts` dele; módulo novo exige alterar o index (aditivo, avisar o usuário).
- Rotas: finas. Apenas `validate(...)`, chamada de service e `res.status().json()`. Sem SQL, sem regra de negócio.
- Services: regra de negócio, transações (`db.transaction`), lançam `AppError`. Exportados como singleton (`export const xService = new XService()` ou objeto literal).
- Repositories: SQL puro com `db.prepare(...)`, **sempre parametrizado** (`?`), mapeiam linha → record (`toRecord`), sem regra de negócio. LIKE com escape (`ESCAPE '\\'`). Datas ISO em UTC pelo default do DDL.
- Tipos compartilhados entre módulos (`*Record`, portas `*Port`) ficam em `services/contracts.ts` — **só adições**. Services que atendem a outro módulo implementam a porta (`class ContactService implements ContactsPort`).
- Rotas que servem arquivo usam `http/send-media-file.ts` (`res.sendFile` com `root` = pasta da mídia, Range/HEAD/ETag, `ENOENT` → `404 MEDIA_NOT_FOUND`); não use caminho absoluto com `dotfiles: 'deny'`, que quebra se `MEDIA_DIR` tiver pasta com ponto (o repo fica em `.internal/`).
- Corpo binário: `app.ts` só tem `express.json()`; use `express.raw` **na própria rota** (ver `http/admin/media.routes.ts`, limite 5 MB, `entity.too.large` → `413 MEDIA_TOO_LARGE`).
- Rotas Robbu permitem injeção de dependências (`createMessageRouter(deps?)`) com defaults lazy (`loadDefault...`); mantenha esse padrão nas rotas Robbu.

## Padrão de uma rota nova (admin)

```ts
// schemas/foo.schema.ts
export const createFooSchema = z.object({ name: z.string().trim().min(1) });
export const fooIdParamsSchema = z.object({ id: z.coerce.number().int().positive() });

// http/admin/foo.routes.ts
export const router = Router();
router.post('/foo', validate({ body: createFooSchema }), (req, res) => {
  res.status(201).json(fooService.create(req.body));
});
router.get('/foo/:id', validate({ params: fooIdParamsSchema }), (req, res) => {
  res.json(fooService.get(Number(req.params.id)));
});
```

Convenções de resposta: criar → `201` com o recurso (contatos devolvem o detalhe); ler/atualizar → `200`; remover e ações sem retorno → `204` (`res.status(204).send()`); ações como `close` → `200` com o recurso.

## Validação

- `validate({ body?, params?, query? })` parseia com Zod e **substitui** `req.body/params/query` pelo valor parseado (transforma/aplica defaults). Use `z.coerce.number()` em params/query.
- Falha Zod → `400 VALIDATION_ERROR` com `details` (tratado no `errorHandler`; não capture).
- Normalizações (ex.: telefone) são feitas via `.transform` no schema.
- Regras entre campos: `superRefine` com `ctx.addIssue({ code: 'custom', path, message })`.

## Erros

- Lance `new AppError(code, status, message, details?)` (`shared/errors.ts`). O `errorHandler` responde `{ error: { code, message, details? } }`.
- Conflitos de UNIQUE: verifique antes **e** capture `SQLITE_CONSTRAINT_UNIQUE` (ver `contact.service.ts`/`template.service.ts`) → `409`.
- Recurso inexistente → 404 com código `<ENTIDADE>_NOT_FOUND`.
- Rotas Robbu protegidas usam o middleware `bearerAuth` **antes** de `validate`.
- Mensagens de erro em português sem acentos.

## Banco de dados

- `db` (`db/connection.ts`) é um singleton `better-sqlite3` síncrono; `initDatabase()` roda `schema.sql` (idempotente) e semeia `settings` com `INSERT OR IGNORE`.
- Alterar tabela/índice = change própria; DDL deve continuar idempotente (`IF NOT EXISTS`). `npm run build` copia o `schema.sql` para `dist` (`scripts/copy-assets.js`).
- Operações que alteram mais de uma tabela devem usar `db.transaction`.
- Mídia: metadados na tabela `media` (`media.repository.ts`), bytes em `MEDIA_DIR` via `media.service.ts` (implementa `MediaPort`); validação/duração de Ogg Opus e detecção de tipo por magic number em `shared/ogg-opus.ts`; URL assinada em `shared/signed-url.ts`.
- Configurações dinâmicas ficam em `settings` via `settingsRepository.get/set`; variáveis de ambiente só semeiam.

## Ambiente

`config/env.ts` valida o `process.env` com Zod no boot e exporta `env`. Nova variável: adicionar ao schema (com default sensato) e ao `.env.example`.

Mídia: `MEDIA_DIR` (padrão `/tmp/audio`, efêmero), `FILE_PUBLIC_BASE_URL` (padrão `http://fake-broker-server:8080`, http/https, sem barra final — é o host que o `ms-agent` baixa na `opah-dev-net`), `FILE_URL_SECRET` (padrão fixo de dev, não vazio) e `FILE_URL_TTL_SECONDS` (padrão 86400).

## Estilo (TypeScript)

Strict, CommonJS (imports sem extensão), arquivos `kebab-case` com sufixo de papel (`x.routes.ts`, `x.service.ts`, `x.repository.ts`, `x.schema.ts`). Tipos de input derivados com `z.infer`. Evitar `any`. ESLint com `@typescript-eslint/no-unused-vars` (prefixe `_` para ignorar). Comentários curtos explicando o "porquê".

## Checklist antes de concluir

- [ ] Nenhum arquivo congelado alterado indevidamente (`contracts.ts` só com adições).
- [ ] Schema Zod valida toda entrada; SQL parametrizado.
- [ ] Erros usam `AppError` com código documentado.
- [ ] `cd server && npm run lint && npm run build`.
- [ ] Testada com `npm run dev` + `curl` (rota nova ou alterada).
- [ ] `docs/routas.md` e skills atualizados.
