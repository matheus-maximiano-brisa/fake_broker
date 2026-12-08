## Why

Contatos, conversas, protocolos e mensagens formam o nucleo de dominio do simulador: e onde o desenvolvedor inspeciona o que foi enviado, responde como o contato, encerra protocolos e remove redirecionamentos. A API Robbu e o webhook consomem esse nucleo por portas definidas na `server-foundation`, o que permite construir este modulo em paralelo aos demais.

## What Changes

- Backend: CRUD de contatos com telefone normalizado unico, conversa 1:1 criada junto, historico de mensagens, filtros (nome, telefone, ID).
- Backend: implementacao de `ContactsPort` e `ConversationsPort` (abertura de protocolo sob demanda, registro de mensagens, redirect, finish idempotente).
- Backend: endpoints admin `POST /admin/protocols/:id/close`, `POST /admin/contacts/:id/redirect/clear` e `POST /admin/contacts/:id/messages` (resposta como contato; bloqueio `409` se `REDIRECIONADA`; chama `WebhookPort.deliver`).
- Frontend: feature `contacts` com lista (filtros), formulario e detalhe (dados, historico, protocolos, responder, encerrar protocolo, remover redirecionamento/encerrar conversa, resumo do redirect).

## Capabilities

### New Capabilities
- `contact-management`: CRUD, normalizacao/unicidade de telefone, filtros e telas de lista/formulario.
- `conversation-protocols`: conversa 1:1, ciclo de vida de protocolo e de status da conversa, historico de mensagens, redirect/finish, acoes administrativas.
- `contact-reply`: resposta como contato pela UI, registro INBOUND, bloqueio quando redirecionada e exibicao do resultado do webhook.

### Modified Capabilities

## Impact

- Server: `repositories/{contact,conversation,protocol,message}.repository.ts`, `services/{contact,conversation,message}.service.ts`, `schemas/{contact,contact-message}.schema.ts`, `http/admin/contacts.routes.ts` e `http/admin/conversations.routes.ts` (preenche stubs).
- Web: `features/contacts/**` (preenche `contacts.routes.ts`).
- Depende de: `server-foundation`, `web-foundation`. Usa `WebhookPort` (implementada por `webhook-settings`) — desenvolver contra duble local ate a integracao.
- Consumido por: `robbu-api` (`ContactsPort`, `ConversationsPort`).
