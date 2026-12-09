# TDD — MSIB-3238 — Simular envio de áudio e arquivos pelo chat do simulador da Robbu (fake_broker)

| Campo | Valor |
|---|---|
| Status | Aprovado |
| Versão | 1.0 |
| Jira | MSIB-3238 |
| PRD de referência | `docs/requirements/MSIB-3238-simular-audio-arquivos-simulador-robbu.md` (v1.0) |
| Última atualização | 2026-12-09 |
| Responsável pelo design técnico | Matheus Maximiano |

## Objetivo técnico

Dar ao `fake_broker` (1) armazenamento de mídia com endereço de download assinado que se comporta como o storage da Robbu e (2) gravação, anexo e envio de mídia pela UI, entregando ao webhook `message: "[arquivo]"` + `file: <URL assinada>`. O áudio é produzido em Ogg Opus e validado com o mesmo algoritmo de duração usado pelo `ms-agent` na MSIB-3234, para que o simulador reproduza fielmente os cenários de interpretação, limite e falha.

A implementação é dividida em duas changes OpenSpec do `fake_broker`, nesta ordem: `media-storage` (fundação, concentra as alterações em arquivos congelados) e `audio-reply` (envio, webhook e UI).

## Contexto atual e evidências

- **Webhook sempre sem arquivo.** `webhookService.deliver(contactId, message)` envia `file: ''` fixo (`server/src/services/webhook.service.ts:43`); contrato em `openspec/specs/webhook-delivery/spec.md`.
- **Resposta como contato só por texto.** `POST /admin/contacts/:id/messages` valida `content` não vazio (`server/src/schemas/contact-message.schema.ts`) e chama `messageService.replyAsContact` (`server/src/services/message.service.ts`), que usa `conversationService.registerInbound` (409 `CONVERSATION_REDIRECTED` em conversa redirecionada, `server/src/services/conversation.service.ts:59-77`) e depois `webhookPort.deliver`.
- **Sem mídia no banco.** `messages` tem apenas `content TEXT` (`server/src/db/schema.sql`); o DDL é idempotente e aplicado no boot (`server/src/db/connection.ts`).
- **Somente JSON no app.** `app.ts` (congelado) registra apenas `express.json()`; a autenticação Bearer é aplicada por rota (`server/src/http/robbu/message.routes.ts:74`), então uma rota pública não exige exceção.
- **Arquivos congelados.** `src/app.ts`, `src/http/admin/index.ts`, `src/http/robbu/index.ts`, `src/db/schema.sql` e `src/services/contracts.ts` (este só aceita adições) — regra do `CLAUDE.md` do projeto.
- **UI.** `contact-detail` tem textarea + "Enviar" e exibe o `WebhookResult` (`web/src/app/features/contacts/presentation/contact-detail/`); `ApiService.post` repassa o body ao `HttpClient` (`web/src/app/core/api.service.ts`), que envia `Blob` com o `type` do blob como `Content-Type`. O Ion já tem os ícones `microphone`, `trash`, `stop`, `send` e `attach` (`web/node_modules/@brisanet/ion`).
- **Rede de desenvolvimento.** O `chatiat-connect` e o `ms-agent` alcançam o simulador por `http://fake-broker-server:8080` na rede `opah-dev-net` (`fake_broker/docker-compose.yml`; `projects/dev/env/chatiat.env.example:17-33`).
- **Contrato a imitar (MSIB-3234 v1.1).** `RobbuInboundPayload` com `message` virando `[arquivo]` e `file` com a URL (`chatiat-connect/server/src/app/integrations/robbu/schemas.py`); o `ms-agent` identifica Ogg Opus por `OggS` + `OpusHead`, mede `(granule da última página − pre-skip) / 48000`, não segue redirect, limita a 5 MB e, em dev, aceita `http` e o host `fake-broker-server` por configuração; o `chatiat-connect` deduplica pelo caminho após `/v2/file/`.
- **Navegadores.** `MediaRecorder` grava `audio/ogg;codecs=opus` no Firefox e `audio/webm;codecs=opus` no Chrome; Safari grava `audio/mp4` (AAC).

## Abordagem proposta

### Change `media-storage`

1. **Tabela `media`** no `schema.sql` (`CREATE TABLE IF NOT EXISTS`): `id TEXT PK` (UUID sem hífens), `message_id` (FK única para `messages`, `ON DELETE CASCADE`), `kind` (`AUDIO`/`FILE`), `mime_type`, `size_bytes`, `duration_ms`, `created_at`.
2. **Bytes em disco** em `MEDIA_DIR` (padrão `/tmp/audio`): `<id>.ogg` para áudio e `<id>.<ext>` para os demais; diretório criado sob demanda; limite de 5 MB (`413 MEDIA_TOO_LARGE`).
3. **`shared/ogg-opus.ts`**: valida `OggS`/`OpusHead`, lê o pre-skip e o granule da última página íntegra, devolve a duração em ms; erro `400 INVALID_AUDIO` para não Ogg Opus ou duração ≤ 0. Detecção dos demais tipos por magic number (JPEG, MP4, WebP, desconhecido).
4. **`shared/signed-url.ts`**: `{FILE_PUBLIC_BASE_URL}/v2/file/<id>?exp=<unix>&sig=<base64url(HMAC-SHA256(FILE_URL_SECRET, "<id>.<exp>"))>`, `exp = agora + FILE_URL_TTL_SECONDS` (86400); validação com `timingSafeEqual`. Reassinatura mantém o caminho.
5. **`GET /v2/file/:id`** (router `files`, público): `403` para assinatura inválida/expirada, `404 MEDIA_NOT_FOUND` sem registro ou arquivo, `res.sendFile` (Range/`206`, `HEAD`), `content-type` "Robbu" (`audio/ogg`, `image/jpeg`, `video/mp4`, `application/octet-stream` para WebP e desconhecidos), nunca redireciona; `id` validado por regex contra path traversal.
6. **`GET /admin/media/:id`** (router `media`): mesmo arquivo com `content-type` real, para a UI.
7. **Configuração**: `MEDIA_DIR`, `FILE_PUBLIC_BASE_URL` (padrão `http://fake-broker-server:8080`), `FILE_URL_SECRET` (padrão fixo de dev), `FILE_URL_TTL_SECONDS` em `config/env.ts` e `.env.example`.
8. **Contratos aditivos** em `contracts.ts`: `MediaRecord`, `MediaPort` (`inspect`, `save`, `findById`, `findByMessageIds`, `signedUrl`), `MessageRecord.media?` e `WebhookPort.deliver(contactId, message, file?)`.
9. **Pontos de extensão**: registrar `files` em `http/robbu/index.ts` e `media` em `http/admin/index.ts`.

### Change `audio-reply`

1. **`POST /admin/contacts/:id/messages/media?kind=AUDIO|FILE`** (router `media`): corpo binário via `express.raw({ type: () => true, limit: '5mb' })` na própria rota (sem alterar `app.ts`); `entity.too.large` → `413`. Ordem: `inspect` (400/413 sem efeito colateral) → contato (404) → transação com `registerInbound(contactId, "[arquivo]")` (409) + `media.save` (arquivo removido se a transação falhar) → `deliver(contactId, "[arquivo]", signedUrl(id))`, sem lançar.
2. **`POST /admin/messages/:id/redeliver`**: exige mensagem `INBOUND` com mídia (`400 NOT_MEDIA_MESSAGE`, `404 MESSAGE_NOT_FOUND`); chama `deliver` com nova assinatura e o mesmo caminho; não registra mensagem.
3. **Webhook**: body com `file ?? ''`.
4. **Histórico**: `messageService.history` anexa `media` (ou `null`) via `MediaPort.findByMessageIds`.
5. **Captura (`features/contacts/data/audio-capture.ts`)**: `getUserMedia` com áudio mono, `MediaRecorder` com timeslice de 1 s (contagem de bytes para o teto), formato `audio/ogg;codecs=opus` se suportado, senão `audio/webm;codecs=opus`, senão "não suportado"; erros por `name` (`NotAllowedError`/`SecurityError`, `NotFoundError`, `NotReadableError`); `track.stop()` sempre.
6. **Remux WebM → Ogg (`features/contacts/data/webm-to-ogg.ts`)**, sem recodificar e sem dependência: parser EBML mínimo (`CodecPrivate` com `OpusHead`, `SimpleBlock`/`BlockGroup`, tamanhos desconhecidos), amostras por pacote pelo byte TOC (48 kHz), páginas Ogg com `OpusHead` (BOS), `OpusTags`, áudio com `granule = pre-skip + amostras acumuladas`, EOS e CRC32 Ogg (`0x04C11DB7`). Assim a fórmula do `ms-agent` devolve a duração gravada.
7. **Componente `audio-recorder`**: máquina de estados `IDLE → REQUESTING → RECORDING → PREVIEW → SENDING`; cronômetro (250 ms); cancelar, parar, descartar, enviar; mínimo de 1 s; teto de 5 min/5 MB com parada automática; pré-escuta com `URL.createObjectURL` (revogada ao sair); liberação de microfone e timers no `DestroyRef`; erro de envio mantém `PREVIEW`.
8. **Anexo**: `<input type="file">` oculto, recusa > 5 MB no cliente, envio com `kind=FILE`.
9. **Histórico na UI**: bolha de áudio (ícone, "Áudio", `m:ss`, `<audio preload="none" src="/admin/media/<id>">`, evento `error` → "Áudio indisponível"); bolha de arquivo (tipo, tamanho, link); "Reenviar entrega" em `INBOUND` com mídia, reaproveitando o painel de `WebhookResult`.
10. **Acessibilidade**: `aria-label` nos botões de ícone, `aria-live` para mudanças de estado, foco por estado, contraste AA.

## Componentes e contratos afetados

| Área | Alteração | Compatibilidade / impacto |
|---|---|---|
| Server — banco | Tabela `media` | Aditiva; DDL idempotente, bancos existentes inalterados |
| Server — rota pública | `GET /v2/file/:id` | Nova; sem Bearer, protegida por HMAC |
| Server — admin | `GET /admin/media/:id`, `POST /admin/contacts/:id/messages/media`, `POST /admin/messages/:id/redeliver` | Novas |
| Server — histórico | `GET /admin/contacts/:id/messages` com `media` | Aditiva (campo novo, `null` em texto) |
| Server — webhook | `file` com a URL quando houver mídia | Texto inalterado (`file: ""`) |
| Server — contratos | `MediaRecord`, `MediaPort`, `media?`, `file?` | Somente adições |
| Server — configuração | `MEDIA_DIR`, `FILE_PUBLIC_BASE_URL`, `FILE_URL_SECRET`, `FILE_URL_TTL_SECONDS` | Opcionais, com padrão |
| Web — `features/contacts` | `audio-recorder`, captura, remux, modelo, serviço, `contact-detail` | Restrito à feature; `core/` e `shared/` inalterados |
| `chatiat-connect` / `ms-agent` | Nenhuma | Configuração de dev definida na MSIB-3234 v1.1 |

## Dados, eventos e migrações

- **Banco:** tabela `media` criada pelo DDL idempotente no boot; sem migração de dados.
- **Arquivos:** em `/tmp/audio`, efêmeros por decisão; ausência tratada como indisponível.
- **Eventos:** Não aplicável — o simulador não publica eventos; a integração é o webhook HTTP existente.

## Alternativas e decisões

| Decisão | Alternativas consideradas | Justificativa |
|---|---|---|
| Tabela `media` separada | Colunas novas em `messages` | `ALTER TABLE ADD COLUMN` não é idempotente no SQLite e quebraria o boot |
| `/tmp/audio` | `server/data/media` (volume persistente), BLOB no SQLite | Decisão do usuário; perda tratada como indisponível; diretório configurável |
| Endereço `http://fake-broker-server:8080` | HTTPS com CA própria e alias `storage.robbu.global` | O `ms-agent` aceita `http` em dev por configuração (MSIB-3234 v1.1); TLS no simulador teria manutenção alta |
| Upload binário com `kind` na query | `multipart/form-data`; base64 em JSON | Sem dependência nova; `kind` explícito garante validação estrita do áudio gravado |
| Remux WebM → Ogg no navegador | Encoder Opus WASM; ffmpeg no server | Sem dependência nem binário nativo; Safari fora do escopo |
| Reentrega sem nova mensagem | Registrar nova mensagem | Na Robbu, a reentrega é a mesma mensagem do WhatsApp (testa a deduplicação) |
| Sem limite de 60 s na UI | Limitar a 60 s | O limite é regra do `ms-agent` e precisa ser testado |
| Duas changes OpenSpec | Uma change | Regra de ownership: arquivos congelados ficam na fundação |

## Riscos, rollout e observabilidade

- **Remux incorreto** (duração errada ou `NOT_AUDIO` no `ms-agent`) → o servidor valida com o mesmo algoritmo e mostra a duração; verificação com `ffprobe` e com o `ms-agent` real.
- **Mudança no WebM do Chrome** → parser aceita `SimpleBlock` e `BlockGroup`; lacing detectado e rejeitado com erro claro.
- **Contexto seguro** → `getUserMedia` funciona em `http://localhost:4200`; acesso pelo IP da máquina não funciona (documentar).
- **Perda de arquivos em `/tmp`** → "indisponível" na UI; reentrega de mídia ausente gera 404 no `ms-agent` e copy de falha, útil para teste.
- **Rollout:** implantar `media-storage` e depois `audio-reply`; para o teste ponta a ponta, o `agent.env` de dev precisa de `AUDIO_TRANSCRIPTION_ALLOW_INSECURE_HTTP=true` e `AUDIO_TRANSCRIPTION_ALLOWED_HOSTS=storage.robbu.global,fake-broker-server`.
- **Observabilidade:** Não aplicável além do resultado do webhook já exibido na UI; ferramenta local.

## Estratégia de verificação

| Critério de aceite do PRD | Verificação | Evidência esperada |
|---|---|---|
| CA01 — Chrome | Gravar 5 s no Chrome; `ffprobe` do arquivo em `/tmp/audio`; inspecionar o body do webhook | Duração ~5 s no histórico e no `ffprobe`; `message: "[arquivo]"` e `file` com `/v2/file/<id>` |
| CA02 — Firefox | Mesmo roteiro no Firefox | Idem, sem conversão |
| CA03 — Cancelar | Cancelar durante a gravação | Nenhuma requisição de envio; indicador do microfone do navegador apagado |
| CA04 — Descartar | Descartar na pré-escuta | Nenhuma requisição de envio |
| CA05 — Gravação curta | Parar antes de 1 s | Aviso; nenhuma requisição |
| CA06 — Acima de 60 s | Gravar 70 s e enviar | `201`; webhook entregue |
| CA07 — Teto técnico | Gravar até 5 min | Parada automática e aviso |
| CA08 — Permissão negada | Negar no prompt do navegador | Mensagem de permissão negada |
| CA09 — Sem suporte | Safari ou navegador sem `MediaRecorder` Opus | Aviso com sugestão de Chrome/Firefox |
| CA10 — Áudio inválido | `curl` com WebM e `kind=AUDIO` | `400 INVALID_AUDIO`; histórico e webhook inalterados |
| CA11 — Anexar arquivo | Anexar JPEG pela UI | Bolha de arquivo; webhook com `[arquivo]` e URL |
| CA12 — Acima de 5 MB | Anexar arquivo de 6 MB; `curl` com 6 MB | Recusa na UI; `413` no server |
| CA13 — Reenviar entrega | Acionar "Reenviar entrega" | Webhook com mesmo caminho e `sig` nova; histórico inalterado |
| CA14 — Redirecionada | Abrir contato com conversa redirecionada; `curl` no upload | Controles desabilitados; `409` sem arquivo órfão |
| CA15 — Endereço do arquivo | `curl` válido, com `Range`, `sig` alterada e `FILE_URL_TTL_SECONDS=1` | `200 audio/ogg`, `206`, `403`, `403` |
| CA16 — Indisponível | Apagar o arquivo em `/tmp/audio` e abrir o histórico | "Áudio indisponível"; `404` em `/admin/media/<id>` |
| CA17 — Falha no envio | Derrubar o server durante o envio | Erro exibido; pré-escuta mantida |
| CA18 — Regressão de texto | Responder por texto | Webhook com `file: ""`; comportamento atual |

Validação complementar: ponta a ponta com `chatiat-connect`/`ms-agent` em dev — áudio curto transcrito, 70 s gera copy de limite, silêncio gera copy de falha, JPEG segue como `[arquivo]`, dois áudios seguidos processados, reentrega descartada como duplicada. `npm run lint` e `npm run build` em `server/` e `web/`.

## Questões em aberto

- Nenhuma.

## Fora do escopo técnico

- HTTPS, certificado próprio ou alias `storage.robbu.global` no simulador.
- Encoder Opus WASM, ffmpeg ou qualquer dependência nova.
- Alterações em `app.ts`, `core/` ou `shared/` do web.
- Persistência durável ou limpeza programada de `/tmp/audio`.

## Histórico de alterações

| Versão | Data | Alteração |
|---|---|---|
| 1.0 | 2026-12-09 | Design técnico inicial, vinculado ao PRD v1.0, consolidando as changes OpenSpec `media-storage` e `audio-reply`. |
