## Purpose

Renderizar templates substituindo marcadores `{{Parametro}}` por valores e buscar templates por nome para o envio via API Robbu.

## Requirements

### Requirement: Renderizacao de template
O sistema SHALL fornecer `renderTemplate(text, params)` que substitui cada `{{parameterName}}` pelo `parameterValue` correspondente.

#### Scenario: Substituicao completa
- **WHEN** `text = "Ola {{Coringa1}}, seu codigo e {{Coringa2}}"` e params `Coringa1=Maria`, `Coringa2=123`
- **THEN** o resultado e `"Ola Maria, seu codigo e 123"`

#### Scenario: Parametro faltante
- **WHEN** o texto contem `{{Coringa2}}` e nao ha valor para ele
- **THEN** lanca `AppError` com `code = MISSING_TEMPLATE_PARAMETER` e status `400`

#### Scenario: Parametro extra
- **WHEN** ha parametros que nao aparecem no texto
- **THEN** sao ignorados

### Requirement: Busca de template por nome
O sistema SHALL fornecer `findByName(name)` retornando o template com esse `name` exato ou `undefined`.

#### Scenario: Template existente
- **WHEN** `findByName("confirmacao_inicial")` e chamado e o template existe
- **THEN** retorna o registro com `text` e `parameters`

#### Scenario: Template inexistente
- **WHEN** o nome nao existe
- **THEN** retorna `undefined`
