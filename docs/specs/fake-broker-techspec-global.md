# Especificacao Tecnica Global - Fake Invenio Center

> **Versao:** 1.0.0 | **Data:** Outubro/2026 | **Tipo:** Techspec Global (Arquitetura)

---

## 1. Resumo Executivo

O **Fake Invenio Center** e um simulador local do canal Robbu/IDR Studio, construido sobre:

- **Repositorio unico, duas aplicacoes independentes** (`web/` e `server/`), sem ferramenta de monorepo
- **Arquitetura pragmatica em camadas** (rotas -> servicos -> repositorios), sem DDD formal
- **Angular 21** com Ion Design System no frontend (scaffold ja existente em `web/`)
- **Node.js + Express** (TypeScript) no backend
- **SQLite** com SQL direto via `better-sqlite3` (sem ORM)

Defaults enxutos: escolhas nao fixadas na solicitacao foram assumidas pelo menor custo (marcadas como *default* na secao 9) e podem ser trocadas.

---

## 2. Visao Arquitetural

```
┌───────────────────┐   /admin/*  (REST da UI)   ┌─────────────────────────────┐
│  web (Angular 21) │ ─────────────────────────▶ │  server (Express, :8080)    │
│  contatos,        │ ◀───────────────────────── │                             │
│  templates,       │                            │  routes ─▶ services ─▶ repos│──▶ SQLite
│  config webhook   │                            │                             │    (arquivo)
└───────────────────┘                            └──────┬───────────▲──────────┘
                                                        │ webhook   │ /v1/login
                                          POST (saida)  ▼           │ /api/v1/message|redirect|finish
                                            ┌─────────────────────────┐
                                            │      chatiat-connect    │
                                            └─────────────────────────┘
```

Tres superficies no backend:

| Superficie | Prefixo | Consumidor | Autenticacao |
|-----------|---------|-----------|--------------|
| API compativel Robbu | `/v1/login`, `/api/v1/message`, `/api/v1/redirect`, `/api/v1/finish` | `chatiat-connect` | Bearer (login simulado) |
| API administrativa | `/admin/*` | Frontend | Nenhuma (uso local) |
| Webhook de saida | URL configurada | `chatiat-connect` (`/robbu/inbound`) | Header `Authorization` = segredo |

---

## 3. Estrutura de Diretorios

```
fake_broker/
├── docs/
│   ├── solicitacao.md
│   └── specs/                       # PRD, Techspec, Roadmap
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example                 # PORT, DB_PATH, WEBHOOK_URL, WEBHOOK_SECRET, FAKE_TOKEN
│   └── src/
│       ├── main.ts                  # bootstrap
│       ├── app.ts                   # monta Express, middlewares, rotas
│       ├── config/env.ts            # leitura/validacao das variaveis
│       ├── db/
│       │   ├── connection.ts        # better-sqlite3
│       │   └── schema.sql           # DDL idempotente (CREATE IF NOT EXISTS)
│       ├── http/
│       │   ├── middlewares/         # bearer-auth, error-handler, validate
│       │   ├── robbu/               # login, message, redirect, finish
│       │   └── admin/               # contacts, templates, conversations, settings
│       ├── services/                # contact, template, message, conversation, webhook
│       ├── repositories/            # acesso SQL por entidade
│       ├── schemas/                 # validacao Zod dos payloads
│       └── shared/                  # phone.ts (normalizacao), template-render.ts, errors.ts
└── web/                             # scaffold Angular existente
    ├── proxy.json                   # /admin/** -> http://localhost:8080
    └── src/app/
        ├── core/                    # layouts, interceptors, services
        ├── shared/                  # componentes e utils
        └── features/
            ├── contacts/            # lista, formulario, detalhe/conversa
            ├── templates/           # lista, formulario
            └── settings/            # configuracao do webhook
```

> O scaffold atual contem `features/plans` (exemplo) e `proxy.json` apontando para `/api/v1` e `/sso`: substituir pelas features acima e pelo proxy `/admin`.

---

## 4. Padroes Arquiteturais

### 4.1 Camadas (backend)

| Camada | Localizacao | Responsabilidade |
|--------|-------------|------------------|
| **HTTP** | `src/http/` | Parse/validacao de entrada (Zod), status codes, auth Bearer |
| **Services** | `src/services/` | Regras de negocio (protocolo, redirect, webhook, render de template) |
| **Repositories** | `src/repositories/` | SQL parametrizado; sem regra de negocio |
| **DB** | `src/db/` | Conexao SQLite e DDL |

### 4.2 Padroes de Dominio

Sem DDD formal. Regras relevantes concentradas em `services/`:

| Padrao | Descricao |
|--------|-----------|
| **Conversa implicita** | Criada junto com o contato (1:1) |
| **Protocolo por demanda** | Aberto na primeira mensagem de saida sem protocolo aberto |
| **Guarda de redirect** | `webhook.service` e o endpoint de resposta da UI consultam o estado da conversa antes de enviar |
| **Erros tipados** | `AppError(code, status)` capturado por um unico `error-handler` |

### 4.3 Convencoes de Arquivos

- Backend: `kebab-case` com sufixo do tipo (`contact.service.ts`, `contact.repository.ts`, `message.schema.ts`).
- Frontend: seguir o scaffold existente (`features/<nome>/presentation|domain|data` conforme `features/plans`; `*.component.ts`, `*.service.ts`).

---

## 5. Stack Tecnologica

| Camada | Tecnologia |
|--------|------------|
| **Organizacao** | Repo unico com `web/` e `server/` (sem Turborepo/Nx) |
| **Frontend** | Angular 21, TypeScript 5.9, Ion Design System (`@brisanet/ion`) |
| **Estilo/qualidade (web)** | ESLint + Prettier, Husky + Commitlint (ja configurados) |
| **Testes (web)** | Vitest (configurado; RN1 dispensa testes unitarios) |
| **Backend** | Node.js (LTS), Express, TypeScript |
| **Banco** | SQLite via `better-sqlite3` (*default*) |
| **ORM** | Nenhum; SQL direto (*default*) |
| **Validacao** | Zod (*default*) |
| **HTTP cliente (webhook)** | `fetch` nativo do Node |
| **Execucao dev** | `tsx watch` (*default*) |
| **Autenticacao** | Login simulado + Bearer fixo |
| **Hospedagem** | Apenas local |
| **CI/CD** | Fora de escopo |

---

## 6. Topicos Especificos

### 6.1 Autenticacao simulada

1. `POST /v1/login` aceita `{Company, Username, Password}` (sem validar) e retorna `{ "access_token": "<FAKE_TOKEN>", "token_type": "Bearer" }`.
2. `bearer-auth` exige `Authorization: Bearer <FAKE_TOKEN>` em `/api/v1/*`; caso contrario, 401.
3. Opcional para testar renovacao: endpoint admin que invalida o token atual (rotaciona `FAKE_TOKEN` em memoria). *Fora do MVP.*

### 6.2 Contratos da API Robbu (fonte: `chatiat-connect`)

**`POST /api/v1/message`** (camelCase)

```json
{
  "text": "",
  "templateName": "confirmacao_inicial",
  "templateParameters": [{ "parameterName": "Coringa1", "parameterValue": "Maria" }],
  "destination": { "countryCode": 55, "phoneNumber": 85999998888 },
  "contact": { "name": "Maria", "updateIfExists": true },
  "invenioPrivateToken": "...", "channel": 3,
  "source": { "countryCode": 55, "phoneNumber": 8531234567, "prospect": false }
}
```

Regras: exatamente um entre `text` e `templateName`; com template, `text == ""`; `templateParameters` so com template. Resposta `200 {"status":"sent"}`. Erros de validacao: `400`.

**`POST /api/v1/redirect`** e **`POST /api/v1/finish`** (PascalCase, plano)

```json
{ "hashPessoa": "...", "Name": "...", "CPFCNPJ": "", "PhoneNumber": "5585999998888", "Email": "",
  "ConversationSummary": "..." }
```

`ConversationSummary` so em redirect (obrigatorio, nao vazio). Resposta `204` sem corpo (o cliente aceita qualquer 2xx).

> Os payloads acima refletem `integrations/robbu/client.py` e `schemas.py`; revisar contra o codigo na implementacao.

### 6.3 Normalizacao de telefone

`normalizePhone(countryCode, phoneNumber)` -> string so com digitos (`"55" + "85999998888"` = `5585999998888`). Para `PhoneNumber` de redirect/finish, remover nao-digitos e, se nao iniciar com `55`, prefixar. Contato localizado/criado por esse valor (UNIQUE).

### 6.4 Webhook de saida

1. UI envia resposta -> `POST /admin/contacts/:id/messages` (valida conversa nao redirecionada, senao `409`).
2. Registra mensagem `INBOUND` na conversa e, se `ATIVA`, chama o webhook.
3. Body: `{ contact: { id, name, document, channel: { phone, email } }, message, file: "" }`; header `Authorization: <segredo>` quando configurado; timeout curto (*default* 10 s).
4. Resultado (status HTTP/erro) devolvido a UI para exibicao; a mensagem permanece registrada mesmo se o webhook falhar.
5. URL/segredo: tabela `settings` (editavel na UI), com valor inicial de `WEBHOOK_URL`/`WEBHOOK_SECRET`.

### 6.5 Protocolo e redirect

- `message` (saida): se nao ha protocolo `ABERTO` na conversa, cria um; registra mensagem `OUTBOUND`.
- `redirect`: conversa -> `REDIRECIONADA`, guarda `ConversationSummary`; contato/conversa inexistentes sao criados (a definir) ou `404` (a definir no Roadmap/techspec do modulo).
- `finish`: encerra protocolos `ABERTO` do contato (idempotente).
- Admin "remover redirecionamento e encerrar": conversa -> `ATIVA`, encerra protocolos abertos.
- Admin "encerrar protocolo": encerra um protocolo especifico.

### 6.6 Renderizacao de template

Substituir marcadores no `text` do template pelos `parameterValue` correspondentes a `parameterName`. Formato do marcador: `{{Coringa1}}` (*default*, a confirmar). Parametro ausente -> `400`.

### 6.7 Modelo de dados (SQLite)

| Tabela | Colunas principais |
|--------|-------------------|
| `contacts` | `id` (INTEGER PK; usado como `hashPessoa`), `name`, `phone` UNIQUE, `document`, `email`, `created_at` |
| `conversations` | `id`, `contact_id` UNIQUE FK, `status` (`ATIVA`/`REDIRECIONADA`), `redirect_summary`, `updated_at` |
| `protocols` | `id`, `conversation_id` FK, `status` (`ABERTO`/`ENCERRADO`), `opened_at`, `closed_at` |
| `messages` | `id`, `conversation_id` FK, `protocol_id` FK, `direction`, `content`, `template_name`, `created_at` |
| `templates` | `id`, `name` UNIQUE, `text`, `parameters` (JSON) |
| `settings` | `key` PK, `value` |

> `hashPessoa` no webhook e o `contacts.id` (string). Em redirect/finish, localizar por `hashPessoa` e, na ausencia, por telefone (*default*).

### 6.8 API administrativa (`/admin`)

| Metodo | Rota | Descricao |
|--------|------|-----------|
| GET/POST | `/admin/contacts` | Listar (filtros `name`, `phone`, `id`) / criar |
| GET/PUT/DELETE | `/admin/contacts/:id` | Detalhe (+ conversa, protocolos) / editar / remover |
| GET | `/admin/contacts/:id/messages` | Historico |
| POST | `/admin/contacts/:id/messages` | Resposta como contato (dispara webhook) |
| POST | `/admin/protocols/:id/close` | Encerrar protocolo |
| POST | `/admin/contacts/:id/redirect/clear` | Remover redirect e encerrar conversa |
| GET/POST/PUT/DELETE | `/admin/templates[/:id]` | CRUD de templates |
| GET/PUT | `/admin/settings/webhook` | Ler/editar URL e segredo |

Remover contato apaga em cascata conversa, protocolos e mensagens.

---

## 7. Modulos do Sistema

| Modulo | Descricao | Entidades Principais |
|--------|-----------|---------------------|
| **robbu-api** | Rotas compativeis com a Robbu | - |
| **contacts** | CRUD e detalhe/conversa | Contact, Conversation, Protocol, Message |
| **templates** | CRUD e renderizacao | Template |
| **webhook** | Envio ao sistema integrado e configuracao | Settings |

---

## 8. Integracoes Externas

| Integracao | Proposito | Prioridade |
|------------|-----------|------------|
| **chatiat-connect** | Consome `/v1/login` e `/api/v1/*`; recebe webhook em `/robbu/inbound` | P0 |

Configuracao no `chatiat-connect` (ambiente local): `ROBBU_API_BASE_URL`, `ROBBU_SEND_MESSAGE_URL`, `ROBBU_HANDOFF_URL`, `ROBBU_FINISH_URL` apontando para o fake; `ROBBU_INBOUND_WEBHOOK_SECRET` igual ao segredo do fake.

---

## 9. Decisoes Arquiteturais

| Decisao | Justificativa |
|---------|---------------|
| Sem monorepo tooling | Duas apps pequenas; evita overhead |
| Arquitetura em camadas simples | Escopo minimo (simulador); DDD/Clean seriam excesso |
| SQLite com `better-sqlite3`, sem ORM (*default*) | Sincrono, zero config, poucas tabelas |
| TypeScript no backend (*default*) | Alinha com o frontend e valida contratos |
| Zod para validacao (*default*) | Schemas reutilizaveis e mensagens claras |
| Prefixo `/admin` para a UI | Evita colisao com `/api/v1/*` (Robbu) e simplifica o proxy |
| Rotas Robbu na raiz do backend, UI via proxy | Contratos identicos aos do canal real |
| Login simulado com token fixo | Exercita o fluxo 401/renovacao sem complexidade |
| Mensagem registrada mesmo se o webhook falhar | Preserva o historico para depuracao |
| Sem testes unitarios | RN1 |

---

## 10. Convencoes de Naming

### Codigo

| Elemento | Convencao | Exemplo |
|----------|-----------|---------|
| Arquivos | kebab-case + sufixo | `contact.service.ts` |
| Classes/tipos | PascalCase | `ContactService` |
| Funcoes/variaveis | camelCase | `normalizePhone` |
| Constantes/env | UPPER_SNAKE_CASE | `WEBHOOK_URL` |
| Payload Robbu | Conforme o contrato (camelCase / PascalCase) | `templateName`, `PhoneNumber` |

### Banco de Dados

| Elemento | Convencao | Exemplo |
|----------|-----------|---------|
| Tabelas | snake_case plural | `contacts` |
| Colunas | snake_case | `created_at` |
| Enums | UPPER_SNAKE_CASE (TEXT + CHECK) | `REDIRECIONADA` |

---

## 11. Testes

| Tipo | Ferramenta | Localizacao | Escopo |
|------|------------|-------------|--------|
| Unitarios | Nenhum (RN1) | - | Nao exigidos |
| Verificacao manual/contrato | `curl` / chamadas reais do `chatiat-connect` | `docs/` (roteiro opcional) | Rotas Robbu e webhook |

O Vitest permanece configurado no `web/`, sem obrigatoriedade de cobertura. Lint e format (ESLint/Prettier) e commits (Commitlint) continuam obrigatorios no frontend; replicar o mesmo no `server/` (*default*).

---

## 12. Techspecs de Features

- `docs/specs/robbu-api/` - rotas e contratos Robbu
- `docs/specs/contacts/` - contatos, conversas e protocolos
- `docs/specs/templates/` - templates
- `docs/specs/webhook/` - webhook e configuracao

---

## 13. Referencias

- **PRD Global**: `docs/specs/fake-broker-prd-global.md`
- **Solicitacao**: `docs/solicitacao.md`
- **chatiat-connect**: `projects/chatiat-connect/server/src/app/integrations/robbu/` (`client.py`, `schemas.py`, `service.py`) e `api/v1/webhook.py`
