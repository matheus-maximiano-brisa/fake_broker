## Context

Contrato da Robbu para midia (PRD/TDD MSIB-3234, em `projects/docs/`): o webhook traz `message: "[arquivo]"` e `file` com URL assinada `.../v2/file/<id>?exp=..&sig=..`, publica, valida por 24 h, que aceita `Range`. O `ms-agent` baixa o arquivo (sem seguir redirect, teto de 5 MB), identifica Ogg Opus pelos bytes e mede a duracao por `(granule final - pre-skip) / 48000`; o `chatiat-connect` deduplica pelo caminho apos `/v2/file/` (sem a query). Em dev, o `ms-agent` aceita `http` e o host `fake-broker-server` por configuracao (RN13/RN14 da v1.1).

Estado atual do fake: `messages(content TEXT)` sem midia; `express.json()` global em `app.ts` (congelado); Bearer aplicado por rota (`message.routes.ts:74`), entao uma rota publica nao precisa de excecao. O container roda com volume apenas em `/app/data`.

Esta change e a fundacao da `audio-reply` e concentra todas as alteracoes em arquivos congelados.

## Goals / Non-Goals

**Goals:**
- Servir arquivos exatamente como o storage da Robbu se comporta para o `ms-agent` e o `chatiat-connect`.
- Validar/medir Ogg Opus com o mesmo algoritmo do `ms-agent`, para que a duracao exibida no fake seja a mesma que decide `TOO_LONG`.
- Deixar contratos e pontos de extensao prontos para a `audio-reply` sem tocar em arquivos congelados de novo.

**Non-Goals:**
- Upload, gravacao, webhook com `file` e UI (change `audio-reply`).
- HTTPS ou alias `storage.robbu.global` (descartado: o `ms-agent` aceita `http` em dev por configuracao).
- Persistencia duravel dos arquivos ou limpeza programada.

## Decisions

**1. Tabela `media` separada, em vez de colunas em `messages`.** `CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, message_id INTEGER NOT NULL UNIQUE REFERENCES messages(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK (kind IN ('AUDIO','FILE')), mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, duration_ms INTEGER, created_at TEXT NOT NULL DEFAULT (...))`. Mantem o `schema.sql` idempotente; `ALTER TABLE ADD COLUMN` nao tem `IF NOT EXISTS` no SQLite e quebraria o boot na segunda execucao. Alternativa descartada: colunas novas em `messages` com migracao condicional via `PRAGMA table_info`.

**2. `id` opaco (`crypto.randomUUID()` sem hifens).** Imita o identificador da Robbu, nao vaza contagem e e o que a dedup do `chatiat-connect` usa. Mesmo `id` em reassinaturas (CA11).

**3. Bytes em `MEDIA_DIR=/tmp/audio` (decisao do usuario).** Audio como `<id>.ogg`; demais arquivos como `<id>.<ext>` derivada do tipo detectado. O SQLite guarda so metadados. O diretorio e criado sob demanda (`fs.mkdirSync(recursive)`). Consequencia aceita: `/tmp` e efemero (recriacao do container, `systemd-tmpfiles` no host); arquivo ausente responde `404 MEDIA_NOT_FOUND` e a UI mostra "audio indisponivel". Para o `ms-agent` isso e irrelevante, pois ele baixa segundos apos o envio.

**4. Parser Ogg Opus proprio (`shared/ogg-opus.ts`), sem dependencia.** Percorre paginas (`OggS`, header de 27 bytes + segment table), confere `OpusHead` no primeiro pacote, le `pre-skip` (uint16 LE no offset 10 do OpusHead) e o `granule_position` (int64 LE) da ultima pagina valida. Retorna `{ durationMs }` ou lanca `AppError('INVALID_AUDIO', 400)`. Deteccao do tipo dos demais arquivos por magic number: JPEG (`FF D8 FF`), MP4 (`ftyp` no offset 4), WebP (`RIFF....WEBP`), senao `application/octet-stream`.

**5. Assinatura (`shared/signed-url.ts`).** `sig = base64url(HMAC-SHA256(FILE_URL_SECRET, id + "." + exp))`, comparada com `crypto.timingSafeEqual`. `FILE_URL_SECRET` tem padrao fixo de dev (nao vazio) para os links sobreviverem a reinicios. `FILE_URL_TTL_SECONDS` permite gerar links curtos para testar expiracao.

**6. `content-type` "como a Robbu".** Mapeamento fixo: AUDIO -> `audio/ogg`; JPEG -> `image/jpeg`; MP4 -> `video/mp4`; WebP e desconhecidos -> `application/octet-stream` (a figurinha real chega assim). A rota admin usa o tipo real (`image/webp`) para a UI exibir.

**7. Envio com `res.sendFile` (Express/`send`).** Ja trata `Range`/`206`, `HEAD` e `ETag`; `dotfiles: 'deny'` e caminho resolvido a partir do `id` validado por regex (`^[a-f0-9]{32}$`), sem path traversal. Nenhuma rota emite redirect.

**8. Pontos de extensao.** `http/robbu/files.routes.ts` (`GET /v2/file/:id`) e `http/admin/media.routes.ts` (`GET /admin/media/:id`) registrados nos `index.ts` congelados. A rota do upload ficara no `media.routes.ts` ou `contacts.routes.ts` da `audio-reply`, sem nova alteracao em `index.ts`.

**9. Contratos aditivos.** Em `contracts.ts`:
```ts
export interface MediaRecord { id: string; messageId: number; kind: 'AUDIO' | 'FILE';
  mimeType: string; sizeBytes: number; durationMs: number | null; createdAt: string; }
export interface MessageRecord { /* existentes */ media?: MediaRecord | null; }
export interface MediaPort {
  save(input: { messageId: number; bytes: Buffer; kind: 'AUDIO' | 'FILE' }): MediaRecord;
  findById(id: string): MediaRecord | undefined;
  findByMessageIds(ids: number[]): Map<number, MediaRecord>;
  signedUrl(id: string): string;
}
// WebhookPort.deliver(contactId: number, message: string, file?: string)
```
`save` valida (Ogg Opus para AUDIO, tamanho para ambos) antes de gravar o arquivo e, se a insercao falhar, remove o arquivo. A validacao isolada tambem e exposta pelo servico (`inspect(bytes, kind)`) para a `audio-reply` rejeitar antes de criar a mensagem.

## Risks / Trade-offs

- [Arquivos somem de `/tmp`] -> `404 MEDIA_NOT_FOUND` tratado; documentado no `.env.example`; `MEDIA_DIR` configuravel.
- [Divergencia do calculo de duracao com o `ms-agent`] -> mesmo algoritmo do TDD; verificar com um audio real da Robbu e um gerado pelo navegador.
- [Ogg malformado (pagina truncada)] -> parser para na ultima pagina integra; sem pagina valida -> `INVALID_AUDIO`.
- [Rota publica sem autenticacao] -> protegida pela assinatura HMAC, como na Robbu; ferramenta local.
- [Ordem do mapeamento do `/v2/file` na raiz] -> caminho exclusivo, sem colisao com `/api/v1/*` e `/admin/*`.

## Migration Plan

DDL idempotente aplicado no boot cria `media`; bancos existentes nao sao afetados. Rollback: remover a change; a tabela orfa nao interfere.

## Open Questions

- Nenhuma.
