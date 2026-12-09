## 1. Server - envio de midia

- [x] 1.1 Adicionar ao `schemas/media.schema.ts` os schemas de `kind` (`AUDIO|FILE`), params de contato e de mensagem
- [x] 1.2 Implementar em `services/message.service.ts` o `replyWithMedia(contactId, bytes, kind)`: `inspect` -> 404 -> transacao (`registerInbound("[arquivo]")` + `media.save`, com limpeza do arquivo em falha) -> `deliver` com `signedUrl`
- [x] 1.3 Implementar `redeliver(messageId)` (404 `MESSAGE_NOT_FOUND`, 400 `NOT_MEDIA_MESSAGE`, nova assinatura, sem nova mensagem)
- [x] 1.4 Incluir `media` (ou `null`) em `messageService.history` via `MediaPort.findByMessageIds`
- [x] 1.5 Adicionar em `http/admin/media.routes.ts` `POST /contacts/:id/messages/media` (`express.raw` na rota, limite 5 MB, `entity.too.large` -> 413) e `POST /messages/:id/redeliver`
- [x] 1.6 Enviar `file ?? ''` no body de `services/webhook.service.ts`

## 2. Web - dados

- [x] 2.1 Adicionar `MessageMedia` e `media` em `ContactMessage` (`domain/contact.model.ts`)
- [x] 2.2 Adicionar `sendMedia(contactId, blob, kind)` e `redeliver(messageId)` ao `data/contact.service.ts`
- [x] 2.3 Implementar `data/audio-capture.ts` (suporte, escolha de formato, `getUserMedia`, `MediaRecorder` com timeslice, mapeamento de erros, liberacao das tracks)
- [x] 2.4 Implementar `data/webm-to-ogg.ts` (EBML minimo, amostras pelo TOC, paginas Ogg com `OpusHead`/`OpusTags`, granule, EOS e CRC32)

## 3. Web - apresentacao

- [x] 3.1 Criar `presentation/audio-recorder` com a maquina de estados (IDLE, REQUESTING, RECORDING, PREVIEW, SENDING), cronometro, cancelar/parar/descartar/enviar, minimo de 1 s, teto de 5 min/5 MB e pre-escuta
- [x] 3.2 Integrar o recorder e o botao de anexo (limite 5 MB) na area de resposta do `contact-detail`, desabilitados quando a conversa estiver `REDIRECIONADA`
- [x] 3.3 Renderizar bolhas de audio (rotulo, duracao, player, "Audio indisponivel") e de arquivo (tipo, tamanho, link) no historico
- [x] 3.4 Adicionar "Reenviar entrega" em mensagens `INBOUND` com midia, reaproveitando o painel de resultado do webhook
- [x] 3.5 Mensagens de erro: nao suportado, permissao negada, sem microfone, microfone ocupado, gravacao curta, falha de gravacao, falha de conversao, falha de envio
- [x] 3.6 Acessibilidade: `aria-label` nos botoes de icone, `aria-live` no estado da gravacao, foco por estado, contraste AA

## 4. Verificacao

- [x] 4.1 `npm run lint` e `npm run build` em `server/` e `web/` sem erros
- [x] 4.2 `curl`: upload Ogg valido (201 e webhook com `file`), WebM com `kind=AUDIO` (400), > 5 MB (413), conversa redirecionada (409 sem arquivo orfao), reentrega (mesmo caminho, nova `sig`, historico inalterado)
- [x] 4.3 Chrome: gravar 5 s, conferir no servidor `durationMs` ~5000 e `ffprobe` do arquivo em `/tmp/audio`; Firefox: idem sem conversao; Safari (se disponivel): aviso de nao suportado
- [x] 4.4 Negar permissao, desconectar o microfone e cancelar gravacao: feedback correto e indicador do microfone do navegador apagado
- [ ] 4.5 Ponta a ponta com `chatiat-connect`/`ms-agent` em dev (TDD MSIB-3234 v1.1): audio curto transcrito (CA01), 70 s gera copy de limite (CA05), silencio gera copy de falha (CA04), JPEG segue como `[arquivo]` (CA09), dois audios seguidos processados (CA10), reentrega descartada como duplicada (CA11); copies aparecem no historico do fake
  - Pendente (2026-12-09): depende da MSIB-3234 (transcricao no `ms-agent` e repasse do `file` no `chatiat-connect`), que precisa deste fake para ser implementada. Parte do fake ja validada: webhook `[arquivo]` + `file` aceito pelo `chatiat-connect` (200 queued) e URL assinada baixada de dentro do `ms-agent` (200 audio/ogg). Executar este roteiro na validacao da MSIB-3234.
