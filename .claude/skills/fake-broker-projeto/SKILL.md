---
name: fake-broker-projeto
description: Visão geral e estado atual do projeto fake_broker (simulador local do Invenio Center/Robbu usado pelo chatiat-connect). Ler ANTES de qualquer implementação, correção ou revisão neste repositório — define estrutura, regras de ownership de arquivos, comandos e qual skill complementar ler (dominio, server, web).
---

# fake_broker — visão geral

Simulador local do Invenio Center / Robbu (Chatiat). Permite testar a integração do `chatiat-connect` sem o ambiente real. Não replica toda a plataforma: só o necessário para a simulação.

## Como usar este conjunto de skills

Antes de implementar, leia nesta ordem e siga como padrão obrigatório:

1. **fake-broker-projeto** (este) — estrutura, ownership, comandos.
2. **fake-broker-dominio** — modelo de dados, estados, fluxos e regras de negócio. Leia sempre que a mudança tocar comportamento.
3. **fake-broker-server** — se mexer em `server/`.
4. **fake-broker-web** — se mexer em `web/`.

Se a implementação mudar algo descrito nessas skills (nova rota, tabela, feature, convenção), **atualize a skill correspondente e `docs/routas.md`** na mesma tarefa. Divergência entre skill e código: o código vence; corrija a skill.

Outras fontes: `docs/solicitacao.md` (requisitos originais RN1–RN4), `docs/specs/` (PRD, Techspec, Roadmap), `docs/routas.md` (referência das rotas), `openspec/specs/<capacidade>/spec.md` (specs vigentes), `openspec/changes/` (changes ativas; `archive/` = já entregues).

## Estrutura

Monorepo sem git na raiz; `server/` e `web/` são projetos independentes (cada um com package.json, ESLint, Prettier, Husky, Commitlint).

| Pasta | Conteúdo |
|---|---|
| `server/` | Express 5 + TypeScript (CommonJS) + SQLite (`better-sqlite3`) + Zod. Node 20+ |
| `web/` | Angular 21 (standalone, signals, OnPush) + Ion Design System (`@brisanet/ion`) + Vitest |
| `docs/` | solicitação, specs (PRD/Techspec/Roadmap), `routas.md` |
| `openspec/` | specs por capacidade e changes (fluxo OpenSpec) |

## Estado atual (todas as changes de fundação arquivadas)

Entregue: server-foundation, robbu-api, contacts-conversations, templates-module, webhook-settings, web-foundation. Funcionalidades:

- API Robbu simulada (`/v1/login`, `/api/v1/message|redirect|finish`) com Bearer token fixo.
- API Admin `/admin` para contatos, histórico/resposta como contato, protocolos, templates e configuração de webhook.
- Webhook de saída (resposta do contato → sistema integrado), respeitando redirecionamento humano.
- Front com três features lazy: `contacts` (lista, formulário, detalhe com chat), `templates` (lista, formulário), `settings` (webhook).
- Não existe: autenticação no admin, paginação, múltiplos canais, testes unitários de negócio (RN1).

## Ownership de arquivos (regra crítica)

Server — **congelados** (só mudam em change própria dedicada): `src/app.ts`, `src/http/admin/index.ts`, `src/http/robbu/index.ts`, `src/db/schema.sql`, `src/services/contracts.ts` (este aceita **apenas adições**; nunca remover/renomear). Cada módulo preenche só o seu `*.routes.ts` e cria arquivos próprios em `repositories/`, `services/`, `schemas/`.

Web — **congelados** nas changes de feature: `app.routes.ts`, `app.config.ts`, `core/**`, `shared/**`, layout. Ajustes nesses só aditivos e pequenos. Cada feature edita apenas `features/<feature>/`.

Se a tarefa exigir tocar um arquivo congelado, avise o usuário e faça a menor alteração aditiva possível.

## Comandos

```bash
# server
cd server && npm install && cp .env.example .env
npm run dev        # http://localhost:8080 (GET /health)
npm run build      # tsc + copia schema.sql
npm run lint && npm run format

# web
cd web && npm install
npm start          # http://localhost:4200, proxy /admin/** -> :8080
npm run build && npm run lint
npm test           # Vitest (ng test --no-watch)
```

Variáveis do server (`.env`): `PORT` (8080), `DB_PATH`, `WEBHOOK_URL`, `WEBHOOK_SECRET` (apenas semeiam `settings`, nunca sobrescrevem valor salvo), `WEBHOOK_TIMEOUT_MS` (10000), `FAKE_TOKEN` (obrigatório, não vazio).

## Convenções gerais

- Idioma: código em inglês; textos de UI, mensagens de erro, comentários e docs em português. Nos arquivos do **server** e mensagens da UI o projeto escreve **sem acentos** (ex.: `Contato nao encontrado`); mantenha.
- Commits: Conventional Commits (Commitlint via Husky).
- Prettier (ambos): 2 espaços, aspas simples, `;`, `printWidth` 100, `trailingComma: es5`, `bracketSameLine`.
- RN1: não é exigido criar testes unitários; valide com `curl`/chamadas reais e `npm run lint` + `npm run build`.
- Nunca commitar `server/data/*.db`, `dist/` ou `.env`.

## Fluxo de trabalho recomendado

1. Ler as skills acima e a spec OpenSpec relacionada.
2. Identificar arquivos congelados envolvidos.
3. Implementar seguindo os padrões de server/web.
4. Rodar `lint` e `build` do(s) projeto(s) alterado(s); testar a rota com `curl` se for server.
5. Atualizar `docs/routas.md` e as skills se o comportamento mudou.
