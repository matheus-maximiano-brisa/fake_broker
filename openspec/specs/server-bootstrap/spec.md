## Purpose

Definir a base do servidor do fake broker: configuracao por ambiente, banco SQLite, tratamento de erros, pontos de extensao de rotas e contratos entre servicos.

## Requirements

### Requirement: Configuracao por ambiente
O servidor SHALL ler `PORT` (padrao 8080), `DB_PATH`, `WEBHOOK_URL`, `WEBHOOK_SECRET` e `FAKE_TOKEN` do ambiente, validando-os na inicializacao, e SHALL fornecer `.env.example`.

#### Scenario: Variaveis ausentes usam padrao
- **WHEN** o servidor inicia sem `PORT` definido
- **THEN** escuta na porta 8080

#### Scenario: Variavel obrigatoria invalida
- **WHEN** `FAKE_TOKEN` esta vazio
- **THEN** o processo falha na inicializacao com mensagem indicando a variavel

### Requirement: Banco SQLite com DDL idempotente
O servidor SHALL abrir o SQLite via `better-sqlite3` com chaves estrangeiras habilitadas e SHALL executar `schema.sql` no boot criando as tabelas `contacts`, `conversations`, `protocols`, `messages`, `templates` e `settings` somente se nao existirem.

#### Scenario: Primeira execucao
- **WHEN** o arquivo do banco nao existe
- **THEN** o arquivo e criado com as 6 tabelas

#### Scenario: Reinicio preserva dados
- **WHEN** o servidor reinicia com banco existente
- **THEN** nenhuma tabela e recriada e os dados permanecem

#### Scenario: Exclusao em cascata
- **WHEN** um contato e removido
- **THEN** sua conversa, protocolos e mensagens sao removidos

### Requirement: Seed de configuracao do webhook
O servidor SHALL inicializar `settings.webhook_url` e `settings.webhook_secret` com `WEBHOOK_URL` e `WEBHOOK_SECRET` apenas quando a chave ainda nao existir.

#### Scenario: Valor editado nao e sobrescrito
- **WHEN** o usuario alterou a URL na UI e o servidor reinicia com outro `WEBHOOK_URL`
- **THEN** o valor salvo no banco e mantido

### Requirement: Tratamento de erros padronizado
O servidor SHALL converter erros em respostas JSON `{ error: { code, message } }` por um unico `error-handler`, mapeando `AppError` para seu status, falha de validacao Zod para `400` e erros inesperados para `500`.

#### Scenario: Validacao falha
- **WHEN** um payload invalido e enviado a uma rota validada
- **THEN** a resposta e `400` com `code = VALIDATION_ERROR`

#### Scenario: Erro de dominio
- **WHEN** um servico lanca `AppError('NOT_FOUND', 404)`
- **THEN** a resposta e `404` com `code = NOT_FOUND`

### Requirement: Montagem de rotas por pontos de extensao fixos
O servidor SHALL montar `/admin` a partir de `http/admin/index.ts` e as rotas Robbu na raiz a partir de `http/robbu/index.ts`, cada um importando routers de caminhos fixos (admin: `contacts`, `templates`, `conversations`, `settings`; robbu: `login`, `message`, `redirect`, `finish`) que existem como stubs vazios.

#### Scenario: Stubs nao quebram o boot
- **WHEN** o servidor inicia apenas com a fundacao
- **THEN** sobe sem erro e `GET /health` responde `200`

### Requirement: Contratos entre servicos
O projeto SHALL publicar `services/contracts.ts` com tipos de registros e portas (`ContactsPort`, `ConversationsPort`, `TemplatesPort`, `WebhookPort`, `RenderTemplate`) sem implementacao.

#### Scenario: Compilacao
- **WHEN** `npm run build` e executado
- **THEN** o TypeScript compila sem erros com os stubs e contratos
