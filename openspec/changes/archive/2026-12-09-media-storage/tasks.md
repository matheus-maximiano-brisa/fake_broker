## 1. Configuracao e contratos

- [x] 1.1 Adicionar `MEDIA_DIR`, `FILE_PUBLIC_BASE_URL` (URL http/https), `FILE_URL_SECRET` (nao vazio) e `FILE_URL_TTL_SECONDS` em `config/env.ts` com os padroes do spec
- [x] 1.2 Documentar as novas variaveis no `.env.example` (incluindo aviso de que `/tmp/audio` e efemero)
- [x] 1.3 Adicionar em `services/contracts.ts` `MediaRecord`, `MediaPort`, `media?` em `MessageRecord` e `file?` em `WebhookPort.deliver` (somente adicoes)

## 2. Dados

- [x] 2.1 Adicionar a tabela `media` (e indice por `message_id`) ao `db/schema.sql` com `CREATE TABLE IF NOT EXISTS`
- [x] 2.2 Implementar `repositories/media.repository.ts` (insert, findById, findByMessageIds)

## 3. Utilitarios

- [x] 3.1 Implementar `shared/ogg-opus.ts`: deteccao `OggS`/`OpusHead`, leitura de pre-skip e granule final, duracao em ms, erro `INVALID_AUDIO`
- [x] 3.2 Implementar deteccao de tipo por magic number (JPEG, MP4, WebP, desconhecido) e mapa de `content-type` "Robbu" x real
- [x] 3.3 Implementar `shared/signed-url.ts` (gerar e validar `exp`/`sig` com HMAC-SHA256 base64url e `timingSafeEqual`)

## 4. Servico e rotas

- [x] 4.1 Implementar `services/media.service.ts` (`MediaPort`: `inspect`, `save` com limite de 5 MB e limpeza em falha, `findById`, `findByMessageIds`, `signedUrl`)
- [x] 4.2 Criar `schemas/media.schema.ts` (params `id` hex de 32 chars; query `exp`/`sig`)
- [x] 4.3 Criar `http/robbu/files.routes.ts` com `GET /v2/file/:id` (403 assinatura/expiracao, 404, `res.sendFile` com content-type Robbu e Range)
- [x] 4.4 Criar `http/admin/media.routes.ts` com `GET /admin/media/:id` (content-type real, Range, 404)
- [x] 4.5 Registrar `files` em `http/robbu/index.ts` e `media` em `http/admin/index.ts`

## 5. Verificacao

- [x] 5.1 `npm run lint` e `npm run build` em `server/` sem erros; boot duas vezes seguidas no mesmo banco (DDL idempotente)
- [x] 5.2 Com um `.ogg` real (ex.: amostra da Robbu ou `ffmpeg -c:a libopus`), salvar via servico e conferir a duracao calculada com `ffprobe`
- [x] 5.3 Com `curl`: download valido (`200`, `audio/ogg`), `Range` (`206`), `sig` invalida (`403`), link expirado com `FILE_URL_TTL_SECONDS=1` (`403`), arquivo apagado (`404`), WebP (`application/octet-stream`)
- [x] 5.4 De dentro do container do `ms-agent` (rede `opah-dev-net`), `curl` na URL assinada `http://fake-broker-server:8080/v2/file/<id>?...` responde `200`
