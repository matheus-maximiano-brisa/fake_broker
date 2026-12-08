## 1. Backend - dominio

- [x] 1.1 Implementar `shared/template-render.ts` (`renderTemplate`, extracao de marcadores) conforme `RenderTemplate`
- [x] 1.2 Implementar `repositories/template.repository.ts` (SQL parametrizado; `parameters` como JSON)
- [x] 1.3 Implementar `services/template.service.ts` (CRUD, derivacao/validacao de `parameters`, `findByName`, erros 404/409)
- [x] 1.4 Criar `schemas/template.schema.ts` (Zod)

## 2. Backend - HTTP

- [x] 2.1 Preencher `http/admin/templates.routes.ts` com GET/POST/PUT/DELETE
- [x] 2.2 Verificar manualmente com `curl` os cenarios dos specs (201, 400, 404, 409)

## 3. Frontend

- [x] 3.1 Criar `features/templates/data` (service sobre `ApiService`) e `domain` (modelos)
- [x] 3.2 Criar lista de templates (Ion) com busca por nome e acao de remover com confirmacao
- [x] 3.3 Criar formulario criar/editar com exibicao dos parametros detectados
- [x] 3.4 Preencher `templates.routes.ts` (lista, novo, editar)

## 4. Verificacao

- [x] 4.1 `lint` e `build` de `server/` e `web/` sem erros
- [x] 4.2 Fluxo ponta a ponta na UI: criar, editar, remover template
