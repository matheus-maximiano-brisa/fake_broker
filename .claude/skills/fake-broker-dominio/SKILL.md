---
name: fake-broker-dominio
description: Modelo de dados, estados, fluxos e regras de negócio do fake_broker (contatos, conversas, protocolos, mensagens, templates, mídia/áudio, redirecionamento humano, webhook). Ler antes de implementar ou alterar qualquer comportamento do server ou da UI para manter as regras consistentes.
---

# fake_broker — domínio e regras de negócio

## Entidades (SQLite, `server/src/db/schema.sql`)

| Tabela | Campos principais | Regras |
|---|---|---|
| `contacts` | id, name, phone (UNIQUE), document, email, created_at | Telefone armazenado normalizado (só dígitos, DDI incluso) |
| `conversations` | id, contact_id (UNIQUE), status `ATIVA`\|`REDIRECIONADA`, redirect_summary, updated_at | **1:1 com contato**, criada junto com ele na mesma transação |
| `protocols` | id, conversation_id, status `ABERTO`\|`ENCERRADO`, opened_at, closed_at | Várias por conversa; no máximo um `ABERTO` por vez na prática |
| `messages` | id, conversation_id, protocol_id (nullable), direction `OUTBOUND`\|`INBOUND`, content, template_name, created_at | OUTBOUND = Robbu → contato; INBOUND = contato → sistema |
| `templates` | id, name (UNIQUE), text, parameters (JSON string[]) | Marcadores `{{nome}}` |
| `settings` | key, value | Chaves `webhook_url`, `webhook_secret` |
| `media` | id (TEXT, hex de 32, opaco), message_id (UNIQUE), kind `AUDIO`\|`FILE`, mime_type, size_bytes, duration_ms (só áudio), created_at | 1:1 com a mensagem INBOUND `[arquivo]`. Só metadados: os bytes ficam em `MEDIA_DIR` (`<id>.ogg` ou `<id>.<ext>`) |

FKs com `ON DELETE CASCADE`: apagar contato apaga conversa, protocolos e mensagens. Mudança de schema exige change própria (arquivo congelado).

## Fluxos

**Envio (`POST /api/v1/message`)** — a ordem importa: 1) resolve conteúdo (texto ou template renderizado; erros de template abortam antes de criar qualquer coisa); 2) normaliza telefone (`countryCode`+`phoneNumber`) e `ensureByPhone` (cria contato+conversa se não existir; `updateIfExists` atualiza só o nome); 3) `registerOutbound` abre protocolo se não houver `ABERTO` e grava a mensagem OUTBOUND (**grava mesmo com conversa REDIRECIONADA**).

**Resposta como contato (`POST /admin/contacts/:id/messages`)** — `registerInbound` grava INBOUND no protocolo `ABERTO` (ou `protocol_id` nulo se não houver) e depois tenta o webhook. Conversa `REDIRECIONADA` → `409 CONVERSATION_REDIRECTED` (nada é gravado). Falha de webhook **nunca** vira erro HTTP: vai no campo `webhook` da resposta.

**Resposta com mídia (`POST /admin/contacts/:id/messages/media?kind=AUDIO|FILE`, corpo binário)** — valida antes de gravar (`MediaPort.inspect`): máx. 5 MB (`413 MEDIA_TOO_LARGE`); `AUDIO` exige Ogg Opus pelos bytes (`OggS` + `OpusHead`, content-type ignorado) com duração `(granule final − pre-skip)/48000` > 0, o mesmo cálculo do `ms-agent` (`400 INVALID_AUDIO`). Conversa `REDIRECIONADA` → `409` sem arquivo órfão. Em transação grava a INBOUND `[arquivo]` + `media` (arquivo removido se falhar) e entrega o webhook com `file` = URL assinada. A UI grava Ogg no Firefox e remuxa WebM → Ogg no Chrome (sem recodificar).

**Reentrega (`POST /admin/messages/:id/redeliver`)** — reenvia o webhook de uma mensagem com mídia com nova assinatura (mesmo caminho `/v2/file/<id>`, o `chatiat-connect` deduplica por ele); não cria mensagem. `404 MESSAGE_NOT_FOUND`, `400 NOT_MEDIA_MESSAGE`; conversa redirecionada → `skipped`.

**Arquivo da mídia** — público em `GET /v2/file/:id?exp=&sig=` (imita o storage da Robbu, sem Bearer): `sig = base64url(HMAC-SHA256(FILE_URL_SECRET, "<id>.<exp>"))`, `exp` em segundos (TTL `FILE_URL_TTL_SECONDS`); reassinar no mesmo segundo avança `exp` 1 s para a URL nunca se repetir. Assinatura ausente/malformada/inválida/expirada → `403 INVALID_FILE_SIGNATURE`. Content-type "como a Robbu" (`audio/ogg`, `image/jpeg`, `video/mp4`; WebP e desconhecidos `application/octet-stream`), `Range`/206, nunca redireciona. A UI usa `GET /admin/media/:id` (sem assinatura, content-type real). Arquivo ausente do disco → `404 MEDIA_NOT_FOUND` ("indisponível" na UI). `/tmp/audio` é efêmero.

**Redirecionamento (`POST /api/v1/redirect`)** — contato resolvido por `hashPessoa` numérico existente, senão por telefone; inexistente é **criado**. Conversa vira `REDIRECIONADA` com `redirect_summary`. Retorna 204. Enquanto redirecionada o webhook é pulado (`skipped: 'REDIRECIONADA'`).

**Remover redirecionamento (`POST /admin/contacts/:id/redirect/clear`)** — atômico: conversa volta a `ATIVA` e encerra todos os protocolos abertos; retorna detalhe + `closed`.

**Finalização (`POST /api/v1/finish`)** — encerra todos os protocolos `ABERTO` do contato; idempotente; contato inexistente é no-op (204). Também é possível encerrar um protocolo pela UI (`POST /admin/protocols/:id/close`, idempotente, não altera `closed_at` se já encerrado).

**Webhook de saída** — POST JSON para `settings.webhook_url`, header `Authorization: <secret>` (sem prefixo Bearer, só se houver segredo), timeout `WEBHOOK_TIMEOUT_MS`. Sucesso = status exatamente 200. Payload:
`{ contact: { id: string, name, document, channel: { phone, email } }, message, file }` — `file` é `""` em texto e a URL assinada em mídia (com `message: "[arquivo]"`). Resultado possível: `{ delivered, skipped?: 'REDIRECIONADA'|'NO_URL', status?, error? }`. Formato definido pelo `chatiat-connect`; não altere sem verificar a compatibilidade.

## Normalização de telefone (`server/src/shared/phone.ts`)

- `normalizePhone(countryCode, phoneNumber)`: concatena DDI + número, só dígitos (usado em `/api/v1/message`).
- `normalizeRawPhone(raw)`: só dígitos e prefixa `55` se não começar com `55` (admin, redirect, finish).
- Sem dígitos → `AppError VALIDATION_ERROR 400`.

## Templates

- Marcador `{{nome}}` (regex `\{\{\s*([\w-]+)\s*\}\}`, único ponto em `shared/template-render.ts`).
- Criar/atualizar: se `parameters` omitido, deriva dos marcadores; se informado, precisa conter todos os marcadores (senão 400). Nome único (409).
- Renderizar: parâmetro ausente → `400 MISSING_TEMPLATE_PARAMETER`; template inexistente no envio → `400 TEMPLATE_NOT_FOUND` (no admin é 404).

## Códigos de erro

Formato único: `{ error: { code, message, details? } }`. Códigos: `VALIDATION_ERROR` 400, `TEMPLATE_NOT_FOUND` 400/404, `MISSING_TEMPLATE_PARAMETER` 400, `UNAUTHORIZED` 401, `CONTACT_NOT_FOUND` 404, `PROTOCOL_NOT_FOUND` 404, `PHONE_CONFLICT` 409, `TEMPLATE_NAME_CONFLICT` 409, `CONVERSATION_REDIRECTED` 409, `INVALID_AUDIO` 400, `NOT_MEDIA_MESSAGE` 400, `INVALID_FILE_SIGNATURE` 403, `MEDIA_NOT_FOUND` 404, `MESSAGE_NOT_FOUND` 404, `MEDIA_TOO_LARGE` 413, `INTERNAL_ERROR` 500. Ao criar novo código, use SCREAMING_SNAKE_CASE e documente em `docs/routas.md`.

## Contratos da API Robbu (vindos do `chatiat-connect`)

Mantenha os nomes exatos do contrato externo: login em PascalCase (`Company`, `Username`, `Password`) → `{ access_token, token_type }`; message em camelCase (`text`, `templateName`, `templateParameters[{parameterName,parameterValue}]`, `destination{countryCode,phoneNumber}`, `contact{name,updateIfExists}`) → `{ status: 'sent' }`; redirect/finish em PascalCase (`PhoneNumber`, `Name`, `CPFCNPJ`, `Email`, `ConversationSummary`) + `hashPessoa` → 204. Campos extras desconhecidos são aceitos sem efeito. Detalhes e exemplos em `docs/routas.md`.
