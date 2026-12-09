## MODIFIED Requirements

### Requirement: Configuracao por ambiente
O servidor SHALL ler `PORT` (padrao 8080), `DB_PATH`, `WEBHOOK_URL`, `WEBHOOK_SECRET`, `FAKE_TOKEN`, `MEDIA_DIR` (padrao `/tmp/audio`), `FILE_PUBLIC_BASE_URL` (padrao `http://fake-broker-server:8080`), `FILE_URL_SECRET` (padrao fixo de desenvolvimento) e `FILE_URL_TTL_SECONDS` (padrao 86400) do ambiente, validando-os na inicializacao, e SHALL fornecer `.env.example`.

#### Scenario: Variaveis ausentes usam padrao
- **WHEN** o servidor inicia sem `PORT` definido
- **THEN** escuta na porta 8080

#### Scenario: Variavel obrigatoria invalida
- **WHEN** `FAKE_TOKEN` esta vazio
- **THEN** o processo falha na inicializacao com mensagem indicando a variavel

#### Scenario: Padroes de midia
- **WHEN** o servidor inicia sem as variaveis de midia
- **THEN** usa `MEDIA_DIR=/tmp/audio`, `FILE_PUBLIC_BASE_URL=http://fake-broker-server:8080` e validade de 86400 s

#### Scenario: Base publica invalida
- **WHEN** `FILE_PUBLIC_BASE_URL` nao e uma URL `http` ou `https`
- **THEN** o processo falha na inicializacao com mensagem indicando a variavel

### Requirement: Montagem de rotas por pontos de extensao fixos
O servidor SHALL montar `/admin` a partir de `http/admin/index.ts` e as rotas Robbu na raiz a partir de `http/robbu/index.ts`, cada um importando routers de caminhos fixos (admin: `contacts`, `templates`, `conversations`, `settings`, `media`; robbu: `login`, `message`, `redirect`, `finish`, `files`).

#### Scenario: Stubs nao quebram o boot
- **WHEN** o servidor inicia apenas com a fundacao
- **THEN** sobe sem erro e `GET /health` responde `200`

#### Scenario: Rota de arquivo publica
- **WHEN** `GET /v2/file/<id>` e chamado sem header `Authorization`
- **THEN** a requisicao chega ao router `files` sem ser barrada pela autenticacao Bearer

### Requirement: Contratos entre servicos
O projeto SHALL publicar `services/contracts.ts` com tipos de registros e portas (`ContactsPort`, `ConversationsPort`, `TemplatesPort`, `WebhookPort`, `RenderTemplate`, `MediaPort`, `MediaRecord`) sem implementacao. `MessageRecord` SHALL aceitar o campo opcional `media` e `WebhookPort.deliver` SHALL aceitar o parametro opcional `file`, sem quebrar chamadores existentes.

#### Scenario: Compilacao
- **WHEN** `npm run build` e executado
- **THEN** o TypeScript compila sem erros com os stubs e contratos

#### Scenario: Compatibilidade aditiva
- **WHEN** um chamador existente invoca `deliver(contactId, message)` sem `file`
- **THEN** o codigo compila sem alteracao
