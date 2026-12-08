## Why

A resposta do contato simulado precisa chegar ao `chatiat-connect` pelo webhook "Receber Mensagem" do IDR Studio (caminho de volta do fluxo passivo). A URL e o segredo mudam conforme o ambiente local do desenvolvedor, entao precisam ser editaveis na UI. Modulo independente, construivel em paralelo.

## What Changes

- Backend: `webhook.service` (implementa `WebhookPort`): monta o body, envia `POST` com `fetch` e timeout, header `Authorization` com o segredo, nao envia se a conversa estiver `REDIRECIONADA`, devolve `WebhookResult` (sem lancar excecao).
- Backend: `GET/PUT /admin/settings/webhook` (URL e segredo) sobre a tabela `settings` com seed do env.
- Frontend: feature `settings` com tela de configuracao do webhook.

## Capabilities

### New Capabilities
- `webhook-delivery`: contrato do body, headers, timeout, guarda de redirect e resultado devolvido.
- `webhook-settings`: leitura/edicao de URL e segredo (API e tela), valor inicial por variavel de ambiente.

### Modified Capabilities

## Impact

- Server: `repositories/settings.repository.ts`, `services/webhook.service.ts`, `schemas/settings.schema.ts`, `http/admin/settings.routes.ts` (preenche stub).
- Web: `features/settings/**` (preenche `settings.routes.ts`).
- Depende de: `server-foundation`, `web-foundation`. Le contato/conversa por repositorios proprios de leitura **ou** por `ContactsPort` de `contracts.ts` (ver design) — sem depender do codigo de `contacts-conversations`.
- Consumido por: `contacts-conversations` (`WebhookPort.deliver`).
