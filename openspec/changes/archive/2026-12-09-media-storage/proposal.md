## Why

A MSIB-3234 faz o `chatiat-connect`/`ms-agent` interpretar mensagens de voz: a Robbu entrega `message: "[arquivo]"` e, em `file`, uma URL assinada (`.../v2/file/<id>?exp=..&sig=..`) que o `ms-agent` baixa, valida como Ogg Opus e mede a duracao. O fake hoje nao guarda arquivos nem expoe essa URL, entao nao ha como testar o fluxo de audio localmente. Esta change cria a infraestrutura de midia; a gravacao/envio pela UI vem na change `audio-reply`, que depende desta.

## What Changes

- Nova tabela `media` (DDL idempotente) com metadados do arquivo vinculado a uma mensagem (`kind` AUDIO/FILE, `mime_type`, `size_bytes`, `duration_ms`).
- Armazenamento dos bytes em disco em `MEDIA_DIR` (padrao `/tmp/audio`), como `<id>.ogg` para audio e `<id>.<ext>` para os demais arquivos.
- Validacao de Ogg Opus pelos primeiros bytes (`OggS` + `OpusHead`) e calculo da duracao pelo mesmo metodo do `ms-agent`: `(granule da ultima pagina - pre-skip) / 48000`.
- URL publica assinada no formato da Robbu: `{FILE_PUBLIC_BASE_URL}/v2/file/<id>?exp=<unix>&sig=<hmac>`, com validade padrao de 24 h.
- Rota publica `GET /v2/file/:id` (sem Bearer), que imita o storage da Robbu: valida assinatura e expiracao (`403`), aceita `Range` (`206`) e devolve o `content-type` que a Robbu usaria (inclusive `application/octet-stream` para figurinha WebP).
- Rota `GET /admin/media/:id` para a UI tocar/baixar o arquivo pelo proxy `/admin`.
- Novas variaveis de ambiente: `MEDIA_DIR`, `FILE_PUBLIC_BASE_URL`, `FILE_URL_SECRET`, `FILE_URL_TTL_SECONDS`.
- Adicoes em `services/contracts.ts`: `MediaRecord`, `MediaPort`, campo opcional `media` em `MessageRecord` e parametro opcional `file` em `WebhookPort.deliver` (somente declaracao; a implementacao do envio e da `audio-reply`).

## Capabilities

### New Capabilities
- `media-files`: armazenamento de arquivos de midia, validacao/duracao de Ogg Opus, URL assinada no formato da Robbu e rotas de download publica (`/v2/file/:id`) e administrativa (`/admin/media/:id`).

### Modified Capabilities
- `server-bootstrap`: novas variaveis de ambiente de midia; novos pontos de extensao fixos `files` (robbu) e `media` (admin); novos tipos/portas em `contracts.ts`.

## Impact

- Arquivos congelados alterados nesta change propria: `src/db/schema.sql`, `src/http/robbu/index.ts`, `src/http/admin/index.ts`, `src/services/contracts.ts` (somente adicoes).
- Novos: `http/robbu/files.routes.ts`, `http/admin/media.routes.ts`, `repositories/media.repository.ts`, `services/media.service.ts`, `shared/ogg-opus.ts`, `shared/signed-url.ts`, `schemas/media.schema.ts`.
- `config/env.ts` e `.env.example`.
- Sem dependencia nova (Node `crypto`, `fs`, Express `res.sendFile`).
- Consumidor externo: o `ms-agent` em dev, com `AUDIO_TRANSCRIPTION_ALLOW_INSECURE_HTTP=true` e `AUDIO_TRANSCRIPTION_ALLOWED_HOSTS` incluindo `fake-broker-server` (PRD/TDD MSIB-3234 v1.1, RN13/RN14).
