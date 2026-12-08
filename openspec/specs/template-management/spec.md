## Purpose

Permitir cadastrar, listar, editar e remover templates (HSM) pela API administrativa e pela UI.

## Requirements

### Requirement: CRUD de templates na API administrativa
O sistema SHALL expor `GET/POST /admin/templates` e `GET/PUT/DELETE /admin/templates/:id` para listar, criar, consultar, editar e remover templates com `name`, `text` e `parameters`.

#### Scenario: Criar template
- **WHEN** `POST /admin/templates` recebe `{name:"confirmacao_inicial", text:"Ola {{Coringa1}}"}`
- **THEN** responde `201` com o template e `parameters = ["Coringa1"]`

#### Scenario: Nome duplicado
- **WHEN** um template com mesmo `name` ja existe
- **THEN** responde `409` com `code = TEMPLATE_NAME_CONFLICT`

#### Scenario: Remover inexistente
- **WHEN** `DELETE /admin/templates/999` e chamado e o id nao existe
- **THEN** responde `404`

### Requirement: Consistencia entre texto e parametros
O sistema SHALL rejeitar com `400` templates cujo `text` contenha marcador nao listado em `parameters` quando `parameters` for informado.

#### Scenario: Marcador fora da lista
- **WHEN** `text = "{{A}} {{B}}"` e `parameters = ["A"]`
- **THEN** responde `400 VALIDATION_ERROR`

### Requirement: Tela de listagem e formulario de templates
A UI SHALL listar templates, permitir criar, editar e remover (com confirmacao) e exibir os parametros detectados no texto.

#### Scenario: Cadastro pela UI
- **WHEN** o usuario preenche nome e texto e salva
- **THEN** o template aparece na listagem

#### Scenario: Erro de nome duplicado
- **WHEN** a API responde `409`
- **THEN** a UI exibe a mensagem e mantem o formulario preenchido
