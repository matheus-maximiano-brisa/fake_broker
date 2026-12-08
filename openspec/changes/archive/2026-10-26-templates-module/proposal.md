## Why

Envios por template (HSM) via `/api/v1/message` precisam de templates cadastrados e de renderizacao com parametros (`Coringa1`, `Coringa2`...). O desenvolvedor tambem precisa cadastrar e manter esses templates pela UI. Este modulo e independente de contatos e webhook, podendo ser construido em paralelo.

## What Changes

- Backend: CRUD `/admin/templates[/:id]` (repositorio, servico, schemas Zod), `TemplatesPort.findByName` e `shared/template-render.ts` (`RenderTemplate`).
- Frontend: feature `templates` (lista, formulario criar/editar, remover) no padrao Ion.
- Regras: nome unico (= `templateName`), texto com marcadores `{{Parametro}}`, lista de parametros esperados; parametros podem ser derivados do texto.
- Renderizacao: substitui `{{parameterName}}` por `parameterValue`; parametro ausente -> `400`.

## Capabilities

### New Capabilities
- `template-management`: CRUD de templates (API administrativa e telas).
- `template-rendering`: busca por nome e renderizacao do texto com parametros, com erros para template inexistente/parametro faltante.

### Modified Capabilities

## Impact

- Server: `repositories/template.repository.ts`, `services/template.service.ts`, `schemas/template.schema.ts`, `http/admin/templates.routes.ts` (preenche stub), `shared/template-render.ts`.
- Web: `features/templates/**` (preenche `templates.routes.ts`).
- Depende de: `server-foundation`, `web-foundation`.
- Consumido por: `robbu-api` (via `TemplatesPort` e `RenderTemplate` de `contracts.ts`).
