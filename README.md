# fake_broker

Simulador local do Invenio Center / Robbu (Chatiat), irmao do `fake_scm`. Permite desenvolver e testar o `chatiat-connect` (e, por tras dele, o `ms-agent`) sem o ambiente real: atua como a API da Robbu (login, envio de mensagem/template, redirecionamento humano, finalizacao e storage de arquivos) e como o contato do WhatsApp, respondendo por texto, audio ou arquivo pela UI e entregando o webhook ao connect.

Monorepo com dois projetos independentes (cada um com seu `package.json`, ESLint, Prettier e Commitlint):

- `server/` - Express 5 + TypeScript + Zod + SQLite (`better-sqlite3`), porta 8080.
- `web/` - Angular 21 (standalone, signals) + Ion Design System (`@brisanet/ion`), porta 4200.
- `docs/` - PRD, Techspec e Roadmap (`docs/specs/`), e PRD/TDD por issue (`docs/requirements/`, `docs/technical-designs/`).
- `openspec/` - specs por capacidade (`openspec/specs/`) e changes (`openspec/changes/`, `archive/`).

## Como rodar

### Local

Requisitos: Node 20+.

```bash
# server
cd server
npm install
cp .env.example .env
npm run dev                         # http://localhost:8080
curl http://localhost:8080/health   # {"status":"ok"}

# web (outro terminal)
cd web
npm install
npm start                           # http://localhost:4200 (proxy /admin/** -> localhost:8080)
```

### Docker (rede `opah-dev-net`)

```bash
cp .env.example .env   # WEBHOOK_URL, WEBHOOK_SECRET e FAKE_TOKEN lidos pelo compose
docker compose up -d --build
```

- `fake-broker-server` em `:8080` e `fake-broker-web` (nginx) em `:4200`, ambos na rede externa `opah-dev-net`.
- Dentro da rede, o `chatiat-connect` e o `ms-agent` acessam o simulador por `http://fake-broker-server:8080`.
- O `WEBHOOK_SECRET` precisa ser igual ao `ROBBU_INBOUND_WEBHOOK_SECRET` do `chatiat-connect`.
- O banco fica em bind mount (`server/data`); os arquivos de midia ficam em `/tmp/audio` dentro do container e somem ao recria-lo.

## Variaveis (`server/.env`)

| Variavel | Padrao | Descricao |
|---|---|---|
| `PORT` | `8080` | Porta do servidor |
| `DB_PATH` | `./data/fake-broker.db` | Arquivo SQLite, criado no boot |
| `FAKE_TOKEN` | `fake-broker-token` | Token devolvido no login e exigido como Bearer nas rotas Robbu (nao pode ser vazio) |
| `WEBHOOK_URL` | vazio | Destino do webhook de resposta do contato |
| `WEBHOOK_SECRET` | vazio | Enviado no header `Authorization` do webhook |
| `WEBHOOK_TIMEOUT_MS` | `10000` | Timeout da entrega do webhook |
| `MEDIA_DIR` | `/tmp/audio` | Pasta dos arquivos de midia (efemera) |
| `FILE_PUBLIC_BASE_URL` | `http://fake-broker-server:8080` | Base da URL assinada enviada no webhook (host que o `ms-agent` baixa) |
| `FILE_URL_SECRET` | `fake-broker-file-url-secret` | Segredo do HMAC da URL assinada (nao pode ser vazio) |
| `FILE_URL_TTL_SECONDS` | `86400` | Validade da URL assinada |

`WEBHOOK_URL` e `WEBHOOK_SECRET` apenas **semeiam** a tabela `settings` (`INSERT OR IGNORE`): depois do primeiro boot, o valor salvo vale e e alterado pela tela Settings ou por `PUT /admin/settings/webhook`. Para voltar ao `.env`, edite pela UI ou apague o banco (perde contatos e templates).

## API que imita a Robbu (consumida pelo `chatiat-connect`)

| Rota | Auth | Descricao |
|---|---|---|
| `POST /v1/login` | - | `{ Company, Username, Password }` -> `{ access_token, token_type }` |
| `POST /api/v1/message` | Bearer | Texto ou template; cria o contato/conversa se preciso e abre protocolo |
| `POST /api/v1/redirect` | Bearer | Redireciona para atendimento humano (204) |
| `POST /api/v1/finish` | Bearer | Encerra os protocolos abertos do contato (204, idempotente) |
| `GET /v2/file/:id?exp=&sig=` | URL assinada | Arquivo de midia como o storage da Robbu (`Range`, sem redirect; 403 se a assinatura for invalida ou expirada) |

## API admin (consumida pela UI, prefixo `/admin`)

- Contatos: `GET/POST /contacts`, `GET/PUT/DELETE /contacts/:id`, `GET /contacts/:id/messages`.
- Resposta como contato: `POST /contacts/:id/messages` (texto) e `POST /contacts/:id/messages/media?kind=AUDIO|FILE` (corpo binario, ate 5 MB).
- Reentrega: `POST /messages/:id/redeliver` (mesma midia, nova assinatura, sem nova mensagem).
- Midia para a UI: `GET /media/:id`.
- Conversa: `POST /contacts/:id/redirect/clear` e `POST /protocols/:id/close`.
- Templates: `GET/POST /templates`, `GET/PUT/DELETE /templates/:id`.
- Webhook: `GET/PUT /settings/webhook`.

Erros sempre no formato `{ error: { code, message, details? } }`.

## Webhook de resposta do contato

`POST {WEBHOOK_URL}` com `Authorization: <WEBHOOK_SECRET>` e o corpo:

```json
{
  "contact": { "id": "48", "name": "Fulano", "document": "", "channel": { "phone": "5588999999999", "email": "" } },
  "message": "[arquivo]",
  "file": "http://fake-broker-server:8080/v2/file/<id>?exp=...&sig=..."
}
```

Em texto, `message` traz o conteudo e `file` vai `""`. Conversa `REDIRECIONADA` (atendimento humano) **nao** dispara webhook (`skipped: 'REDIRECIONADA'`). Falha de entrega nunca vira erro HTTP: o resultado aparece na resposta e na UI.

## Audio e arquivos (MSIB-3238)

- No detalhe do contato, o botao de microfone grava uma nota de voz (minimo 1 s, teto de 5 min/5 MB, sem limite de 60 s, que e regra do `ms-agent`) e o botao de clipe anexa um arquivo de ate 5 MB.
- O audio e sempre enviado em Ogg Opus: o Firefox grava direto; o Chrome grava WebM e a UI converte para Ogg sem recodificar. Safari nao e suportado.
- O server valida o Ogg Opus e calcula a duracao com o mesmo algoritmo do `ms-agent`, entao a duracao do historico e a mesma que decide o limite de transcricao.
- "Reenviar entrega" reenvia o mesmo arquivo (mesmo caminho `/v2/file/<id>`), util para testar a deduplicacao do `chatiat-connect`.
- Para o `ms-agent` baixar o arquivo em dev: `AUDIO_TRANSCRIPTION_ALLOW_INSECURE_HTTP=true` e `AUDIO_TRANSCRIPTION_ALLOWED_HOSTS=storage.robbu.global,fake-broker-server` (TDD MSIB-3234 v1.1).

Para copiar os arquivos gravados do container: `docker cp fake-broker-server:/tmp/audio ./audio`.

## Scripts

Server: `dev` (tsx watch), `build` (tsc + copia `schema.sql` para `dist`), `start`, `lint`, `format`.
Web: `start`, `build`, `test`, `lint`, `format`.

## Testes

Pela RN1 o projeto nao exige testes unitarios. A validacao e feita com `npm run build`, `npm run lint`, `curl` e chamadas reais do `chatiat-connect`.

## Documentacao

- Especificacao global (PRD, Techspec, Roadmap): `docs/specs/`; PRD/TDD por issue: `docs/requirements/` e `docs/technical-designs/`.
- Specs vigentes por capacidade: `openspec/specs/<capacidade>/spec.md`.
- Regras de arquitetura, ownership de arquivos e convencoes: `CLAUDE.md` e as skills em `.claude/skills/fake-broker-*`.
- Detalhes de cada projeto: [`server/README.md`](server/README.md) e [`web/README.md`](web/README.md).
