## Why

O `chatiat-connect` precisa conversar com o fake exatamente como conversaria com a Robbu: login, envio de mensagem (texto/template), redirect para humano e finalizacao. Qualquer divergencia de contrato quebra a simulacao, entao esta superficie e o ponto P0 do projeto. Pode ser construida em paralelo consumindo as portas de `contracts.ts`.

## What Changes

- `POST /v1/login`: retorna `{access_token, token_type}` com `FAKE_TOKEN`, sem validar credenciais.
- Middleware `bearer-auth` em `/api/v1/*` (401 sem token valido).
- `POST /api/v1/message` (camelCase): texto livre **xor** template; normaliza telefone, garante contato, renderiza template, registra mensagem OUTBOUND e abre protocolo se preciso; responde `200 {"status":"sent"}`.
- `POST /api/v1/redirect` e `POST /api/v1/finish` (PascalCase, plano): localizam o contato por `hashPessoa` e/ou telefone; respondem `204`.
- Schemas Zod fieis ao `chatiat-connect` (`client.py`, `schemas.py`).

## Capabilities

### New Capabilities
- `robbu-auth`: login simulado e validacao de Bearer.
- `robbu-message-api`: envio de mensagem por texto ou template.
- `robbu-handoff-finish-api`: redirect (handoff) e finish com resolucao de contato.

### Modified Capabilities

## Impact

- Server: `schemas/{message,redirect,finish,login}.schema.ts`, `http/middlewares/bearer-auth.ts`, `http/robbu/{login,message,redirect,finish}.routes.ts` (preenche stubs).
- Docs: `docs/robbu-api-verificacao.md` (roteiro de verificacao, task 4.4).
- Sem frontend.
- Depende de: `server-foundation`. Consome `ContactsPort`, `ConversationsPort`, `TemplatesPort` e `RenderTemplate` (implementados por `contacts-conversations` e `templates-module`); desenvolver contra dobles em memoria e validar integrado apos o merge das duas.
- Tarefa de validacao final: conferir payloads contra `projects/chatiat-connect/server/src/app/integrations/robbu/` (`client.py`, `schemas.py`, `service.py`).
