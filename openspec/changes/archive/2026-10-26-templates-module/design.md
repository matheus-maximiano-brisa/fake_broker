## Context

Tabela `templates(id, name UNIQUE, text, parameters JSON)` ja existe no DDL da `server-foundation`. O `chatiat-connect` envia `templateParameters: [{parameterName:"Coringa1", parameterValue:"..."}]` e `templateName`. O formato do marcador e *default* `{{Coringa1}}` (a confirmar, PRD 2 / Techspec 6.6).

## Goals / Non-Goals

**Goals:**
- CRUD completo de templates (API + UI).
- Renderizacao pura e reutilizavel (`renderTemplate`) e busca por nome (`findByName`) conforme `contracts.ts`.

**Non-Goals:**
- Aprovacao/versionamento de HSM, midia, botoes.
- Enviar mensagens (feito no `robbu-api`).

## Decisions

**1. Marcador `{{Nome}}`** com regex `/\{\{\s*([\w-]+)\s*\}\}/g`. Mantido em um unico lugar (`shared/template-render.ts`) para troca facil se o formato mudar.

**2. `parameters` derivado e validado.** Ao salvar, se `parameters` nao for enviado, e extraido dos marcadores do `text`; se enviado, todo marcador do texto deve constar na lista (senao `400`). Persistido como JSON (`TEXT`).

**3. `renderTemplate(text, params)`**: monta `Map(parameterName->parameterValue)`; marcador sem valor -> `AppError('MISSING_TEMPLATE_PARAMETER', 400)`; parametros extras sao ignorados. Funcao pura, sem acesso a banco.

**4. Erros.** Nome duplicado -> `409 TEMPLATE_NAME_CONFLICT`; id inexistente -> `404`. Template inexistente no envio e tratado pelo consumidor (`robbu-api`) com `TEMPLATE_NOT_FOUND` (`400`, definido nesta change em `shared/errors` apenas como constante de codigo).

**5. Remocao** nao verifica mensagens historicas (guardam `template_name` em texto, sem FK).

**6. Frontend.** `features/templates/{presentation,domain,data}`: lista (Ion table, busca por nome), formulario (nome, texto, parametros exibidos a partir do texto), confirmacao de exclusao. Reutiliza `ApiService` da `web-foundation`.

## Risks / Trade-offs

- [Formato de marcador divergir do esperado] -> isolado em um arquivo; confirmar com o time do `chatiat-connect`.
- [Edicao do nome de um template em uso por integracao] -> aceito (simulador); apenas `409` em duplicidade.
