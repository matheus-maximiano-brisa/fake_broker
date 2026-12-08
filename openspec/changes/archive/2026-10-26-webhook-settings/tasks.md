## 1. Backend - configuracao

- [x] 1.1 Implementar `repositories/settings.repository.ts` (get/set por chave)
- [x] 1.2 Criar `schemas/settings.schema.ts` (URL http/https ou vazia; segredo opcional)
- [x] 1.3 Preencher `http/admin/settings.routes.ts` (`GET/PUT /admin/settings/webhook`)

## 2. Backend - entrega

- [x] 2.1 Implementar `repositories/webhook-context.repository.ts` (contato + status da conversa por id)
- [x] 2.2 Implementar `services/webhook.service.ts` (`WebhookPort`: body, header, guarda de redirect, `AbortSignal.timeout`, `WebhookResult` sem excecao)
- [x] 2.3 Verificar com um receptor local (ex.: servidor de eco) os cenarios: 200, 500, timeout, sem URL, redirecionada, com/sem segredo

## 3. Frontend

- [x] 3.1 Criar `features/settings/data` e `domain`
- [x] 3.2 Criar formulario de configuracao (URL, segredo) com validacao e feedback
- [x] 3.3 Preencher `settings.routes.ts`

## 4. Verificacao

- [x] 4.1 `lint` e `build` de `server/` e `web/` sem erros
- [x] 4.2 Editar a URL pela UI e confirmar a persistencia apos reiniciar o servidor
