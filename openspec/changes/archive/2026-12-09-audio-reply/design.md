## Context

Depende da `media-storage`, que entrega a tabela `media`, `MediaPort` (`inspect`, `save`, `findByMessageIds`, `signedUrl`), as rotas `GET /v2/file/:id` e `GET /admin/media/:id`, o ponto de extensao `http/admin/media.routes.ts` e os contratos aditivos (`MessageRecord.media?`, `WebhookPort.deliver(..., file?)`).

Contrato a imitar (PRD/TDD MSIB-3234 v1.1): midia chega ao webhook como `message: "[arquivo]"` + `file: <URL assinada>`; nota de voz do WhatsApp e Ogg Opus; o `ms-agent` rejeita o que nao for `OggS`+`OpusHead` (`NOT_AUDIO`), mede a duracao pelo granule e decide `TOO_LONG` acima do limite (padrao 60 s); o `chatiat-connect` deduplica pelo caminho `/v2/file/<id>`.

Fluxo atual de resposta: `POST /admin/contacts/:id/messages` -> `messageService.replyAsContact` -> `conversationService.registerInbound` (409 se redirecionada) -> `webhookPort.deliver`. `app.ts` (congelado) so tem `express.json()`. Na UI, `contact-detail` tem textarea + "Enviar" e exibe o `WebhookResult`. `ApiService.post` repassa o body ao `HttpClient`, que envia `Blob` com o `type` do blob como `Content-Type`.

Navegadores (`MediaRecorder`): Firefox grava `audio/ogg;codecs=opus`; Chrome grava `audio/webm;codecs=opus` (Ogg pode existir em versoes recentes, detectado por `isTypeSupported`); Safari grava `audio/mp4` (fora do suporte).

## Goals / Non-Goals

**Goals:**
- Experiencia de gravacao no estilo WhatsApp Web, entregando ao `chatiat-connect` exatamente o que a Robbu entregaria.
- Permitir testar localmente CA04/CA05/CA06/CA07 (duracao e audio inaudivel), CA09 (outros arquivos), CA10 (dois audios) e CA11 (reentrega).

**Non-Goals:**
- Safari/AAC, encoder WASM, recodificacao.
- Exibir a transcricao (fica no `chatiat-connect`).
- Audio em mensagens `OUTBOUND` (o agente nao responde por audio).

## Decisions

**1. Upload binario cru, com `kind` na query.** `POST /admin/contacts/:id/messages/media?kind=AUDIO|FILE` com `express.raw({ type: () => true, limit: '5mb' })` aplicado **na rota** (sem tocar `app.ts`). Erro de tamanho do body-parser (`entity.too.large`) convertido em `AppError('MEDIA_TOO_LARGE', 413)`. Alternativas descartadas: `multipart/form-data` (exigiria `multer`, dependencia nova) e base64 em JSON (+33% e limite do `express.json`). `kind` explicito porque a gravacao exige validacao estrita (um audio quebrado deve falhar, nao virar "arquivo"), enquanto o anexo aceita qualquer coisa.

**2. Ordem de validacao e atomicidade.** `inspect(bytes, kind)` antes de tudo (400/413 sem efeito colateral) -> checagem de contato (404) -> em `db.transaction`: `registerInbound(contactId, "[arquivo]")` (409) + `media.save`. O arquivo e escrito antes do insert da midia e removido se a transacao falhar, entao 409 nao deixa lixo em disco. So depois do commit: `deliver(contactId, "[arquivo]", signedUrl(id))`, nunca lancando (mesmo padrao de `replyAsContact`).

**3. Reentrega.** `POST /admin/messages/:id/redeliver` busca a mensagem, sua midia e o contato dono (`repositories/message-context.repository.ts`, um JOIN `messages` -> `conversations` so de leitura, porque nenhum repositorio existente expoe o contato a partir da mensagem e `conversation.repository` pertence a outro modulo); exige `INBOUND` com midia (`400 NOT_MEDIA_MESSAGE`); chama `deliver` com nova `signedUrl` (mesmo caminho). Nao registra mensagem: na Robbu, a reentrega e a mesma mensagem do WhatsApp. Se a conversa estiver `REDIRECIONADA`, o proprio `deliver` retorna `skipped: 'REDIRECIONADA'`, coerente com o texto; na UI o botao "Reenviar entrega" fica desabilitado nesse estado, como os demais controles de resposta.

**4. Webhook.** `webhook.service` passa a usar `file ?? ''` no body. Texto inalterado.

**5. Historico com midia.** `messageService.history` busca as mensagens e chama `MediaPort.findByMessageIds` uma vez, anexando `media` (ou `null`). Evita JOIN no repositorio de mensagens de outro modulo.

**6. Rotas no `media.routes.ts`.** Upload e reentrega ficam no router `media` (admin), ja registrado pela `media-storage`, mantendo `contacts.routes.ts` intacto.

**7. Captura no navegador (`features/contacts/data/audio-capture.ts`).** Encapsula `getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })` e `MediaRecorder` com `timeslice` de 1 s (permite contar bytes para o teto de 5 MB). Escolha do formato: `audio/ogg;codecs=opus` se `isTypeSupported`, senao `audio/webm;codecs=opus`, senao "nao suportado". Erros do `getUserMedia` mapeados por `name`: `NotAllowedError`/`SecurityError` -> permissao negada; `NotFoundError` -> sem microfone; `NotReadableError` -> microfone ocupado. `stop()` sempre chama `track.stop()` em todas as tracks.

**8. Remux WebM -> Ogg (`features/contacts/data/webm-to-ogg.ts`), sem dependencia.**
- Parser EBML minimo: le `Tracks > TrackEntry > CodecPrivate` (o Chrome grava ali o `OpusHead` completo) e os `SimpleBlock`/`Block` de `Cluster`, aceitando tamanhos desconhecidos (o `MediaRecorder` grava `Segment`/`Cluster` com tamanho indefinido).
- Cada bloco e um pacote Opus; amostras por pacote derivadas do byte TOC (config -> duracao do frame; codigo 0/1/2/3 -> 1/2/2/N frames), em 48 kHz.
- Escrita Ogg: pagina BOS com `OpusHead` (se `CodecPrivate` ausente, gera `OpusHead` com 1 canal, pre-skip 312, 48000 Hz), pagina com `OpusTags` (vendor "fake_broker"), paginas de audio agrupando pacotes (ate 255 segmentos) com `granule = pre-skip + amostras acumuladas`, ultima pagina com flag EOS; CRC32 Ogg (polinomio `0x04C11DB7`, sem reflexao) por pagina; `serial` aleatorio.
- O granule assim calculado faz a formula do `ms-agent` (`(granule - pre-skip)/48000`) devolver exatamente a soma das amostras gravadas.
- Alternativas descartadas: encoder Opus WASM (dependencia nova, so necessario para Safari) e ffmpeg no server (binario nativo).

**9. Componente `audio-recorder` (`features/contacts/presentation/audio-recorder/`).** Maquina de estados com signals:

```
IDLE --mic--> REQUESTING --ok--> RECORDING --parar--> PREVIEW --enviar--> SENDING --201--> IDLE
                  |erro             |cancelar/destroy     |descartar         |erro -> PREVIEW
                  v                 v                     v
                 IDLE (aviso)      IDLE                  IDLE
RECORDING --5 min ou 5 MB--> PREVIEW (aviso)    PARAR com < 1 s --> IDLE (aviso)
```
Input `disabled` (conversa redirecionada) e output `send` com `{ blob, durationMs }`; o `contact-detail` faz o POST e devolve o resultado (sucesso volta a IDLE, erro mantem PREVIEW). Cronometro por `setInterval` de 250 ms a partir de `performance.now()`. Pre-escuta com `<audio controls>` e `URL.createObjectURL`, revogada ao descartar/enviar/destruir. `DestroyRef.onDestroy` libera microfone e timers. Icones Ion: `microphone`, `trash`, `stop`, `send`. Acessibilidade: `aria-label` nos botoes de icone, cronometro em `aria-live="polite"` (anuncio a cada mudanca de estado, nao a cada segundo), foco movido para o botao principal de cada estado.

**10. Anexo.** Botao `attach` abre `<input type="file">` oculto; recusa > 5 MB no cliente; envia com `kind=FILE` e o `type` do arquivo.

**11. Bolhas de midia no historico.** Audio: icone, "Audio", duracao `m:ss` e `<audio controls preload="none" src="/admin/media/<id>">`; evento `error` troca por "Audio indisponivel". Arquivo: "Arquivo", `mimeType` e tamanho formatado, link para `/admin/media/<id>` em nova aba. "Reenviar entrega" (botao ghost `sm`) em `INBOUND` com midia, desabilitado com a conversa `REDIRECIONADA`; o resultado usa o mesmo painel de `WebhookResult` do texto.

## Risks / Trade-offs

- [Remux incorreto gera duracao errada ou `NOT_AUDIO` no `ms-agent`] -> o servidor valida com o mesmo algoritmo e mostra a duracao; verificar com `ffprobe` e com o `ms-agent` real; erro de remux vira mensagem "Falha ao converter o audio".
- [Chrome muda o formato do WebM (ex.: `BlockGroup`, lacing)] -> parser aceita `SimpleBlock` e `BlockGroup > Block`; lacing nao usado pelo Chrome para Opus, mas detectado e rejeitado com erro claro.
- [`getUserMedia` exige contexto seguro] -> funciona em `http://localhost:4200`; acesso pelo IP da maquina nao funciona (documentar).
- [Arquivo apagado de `/tmp/audio`] -> player mostra "Audio indisponivel"; reentrega de midia sem arquivo ainda envia a URL (o `ms-agent` recebera 404 e o cliente recebera a copy de RN05, util para testar falha de download).
- [Safari] -> aviso de nao suportado.

## Migration Plan

Sem alteracao de dados alem da `media-storage`. Implantar depois dela. Rollback: remover a change; mensagens `[arquivo]` existentes continuam exibidas como texto.

## Open Questions

- Nenhuma.
