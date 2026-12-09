## Why

Com a MSIB-3234, o `chatiat-connect`/`ms-agent` passa a interpretar mensagens de voz do WhatsApp. Para testar isso sem a Robbu real, o operador do fake precisa responder como contato **por audio**, com uma experiencia parecida com a do WhatsApp Web, e o fake precisa entregar o webhook exatamente como a Robbu entrega uma midia: `message: "[arquivo]"` e `file` com a URL assinada. Tambem faltam meios de exercitar localmente os casos de outros arquivos (CA09) e de reentrega da mesma midia (CA11). Depende da change `media-storage`.

## What Changes

- Gravacao de audio no detalhe do contato: botao de microfone, pedido de permissao, indicador de gravacao com cronometro, cancelar, parar, pre-escuta e enviar.
- Producao de Ogg Opus no navegador: Ogg nativo do `MediaRecorder` quando suportado (Firefox) ou remux WebM -> Ogg sem recodificar (Chrome). Safari fora do suporte, com aviso.
- Tratamento de erros: navegador sem suporte, permissao negada, sem microfone, microfone ocupado, falha de gravacao/conversao/envio; bloqueio de gravacoes vazias ou com menos de 1 s; teto tecnico de 5 min ou 5 MB (sem limitar a 60 s, para permitir testar `TOO_LONG`).
- Envio de arquivo qualquer (JPEG, MP4, WebP etc.) como contato, para testar `NOT_AUDIO` (CA09).
- Acao "Reenviar entrega" em mensagens com midia: reenvia o webhook com o mesmo `/v2/file/<id>` e nova assinatura, sem nova mensagem no historico (CA11).
- Endpoints `POST /admin/contacts/:id/messages/media?kind=AUDIO|FILE` (corpo binario) e `POST /admin/messages/:id/redeliver`.
- Webhook passa a enviar `file` com a URL assinada quando a mensagem tem midia (texto continua com `file: ""`).
- Historico retorna a midia de cada mensagem; a UI exibe player com duracao e rotulo "Audio" (ou "Arquivo" com tipo e tamanho), e "Audio indisponivel" quando o arquivo nao existe mais.

## Capabilities

### New Capabilities
- `contact-media-reply`: gravacao/anexo e envio de midia como contato, reentrega da mesma midia e exibicao de midia no historico da UI.

### Modified Capabilities
- `webhook-delivery`: o body passa a carregar `file` com a URL assinada quando houver midia.
- `conversation-protocols`: o historico de mensagens inclui os metadados da midia.

## Impact

- Server: `http/admin/media.routes.ts` (rotas novas), `services/message.service.ts` (envio de midia, reentrega e historico com midia), `services/webhook.service.ts` (`file`), `schemas/media.schema.ts` e `repositories/message-context.repository.ts` (novo, so leitura: contato dono de uma mensagem, usado pela reentrega).
- Web (`features/contacts/`): componente `audio-recorder`, adaptador de captura e remux WebM -> Ogg em `data/`, `contact.model.ts`, `contact.service.ts` e `contact-detail`. Fora da feature, apenas `web/nginx.conf.template`: `client_max_body_size 6m` em `/admin/` (o padrao de 1 MB do nginx barrava audios de ~60 s ou mais no container).
- Sem arquivo congelado alterado (dependencias de contrato e pontos de extensao ja entregues pela `media-storage`).
- Sem dependencia nova no server nem no web.
- Validacao ponta a ponta com o `chatiat-connect`/`ms-agent` em dev, configurados conforme o TDD MSIB-3234 v1.1.
