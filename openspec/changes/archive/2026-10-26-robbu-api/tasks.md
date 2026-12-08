## 1. Autenticacao

- [x] 1.1 Criar `schemas/login.schema.ts` e preencher `http/robbu/login.routes.ts` (`POST /v1/login`)
- [x] 1.2 Implementar `http/middlewares/bearer-auth.ts` e aplica-lo a `/api/v1/*` (sem editar stubs alheios: aplicar dentro dos routers `message|redirect|finish`)

## 2. Mensagem

- [x] 2.1 Criar `schemas/message.schema.ts` (Zod com refinamentos texto xor template; numeros ou strings em `phoneNumber`)
- [x] 2.2 Preencher `http/robbu/message.routes.ts` como fabrica `createMessageRouter(deps)` com defaults apontando para os singletons reais
- [x] 2.3 Implementar o fluxo: renderizar template -> `ensureByPhone` -> `registerOutbound` -> `200 {"status":"sent"}`
- [x] 2.3a Aplicar `updateIfExists` via `ContactsPort.updateById` quando o contato ja existir
- [x] 2.4 Garantir ausencia de efeitos colaterais em erro de template

## 3. Redirect e finish

- [x] 3.1 Criar `schemas/redirect.schema.ts` e `schemas/finish.schema.ts` (PascalCase, defaults vazios)
- [x] 3.2 Implementar resolucao de contato (`hashPessoa` -> telefone via `normalizeRawPhone`) em helper compartilhado das duas rotas
- [x] 3.3 Preencher `redirect.routes.ts` (cria contato inexistente, `registerRedirect`, `204`)
- [x] 3.4 Preencher `finish.routes.ts` (`finish` idempotente, `204`)

## 4. Verificacao

- [x] 4.1 Verificar com `curl` e dobles em memoria das portas todos os cenarios dos 3 specs
- [x] 4.2 Conferir os payloads contra `projects/chatiat-connect/server/src/app/integrations/robbu/` (`client.py`, `schemas.py`, `service.py`) e ajustar o schema se divergir
- [x] 4.3 Apos o merge de `contacts-conversations` e `templates-module`, remover dobles e executar fluxo real: login -> message (texto e template) -> redirect -> finish
- [x] 4.4 Documentar em `docs/` o roteiro de verificacao e as variaveis `ROBBU_*` do `chatiat-connect` apontando para o fake
