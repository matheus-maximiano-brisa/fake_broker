## Purpose

Normalizar numeros de telefone para o formato E.164 BR (apenas digitos), de forma consistente entre a API Robbu e a API administrativa.

## Requirements

### Requirement: Normalizacao a partir de codigo do pais e numero
O sistema SHALL fornecer `normalizePhone(countryCode, phoneNumber)` retornando apenas digitos concatenados (padrao E.164 BR).

#### Scenario: Numeros inteiros
- **WHEN** `countryCode = 55` e `phoneNumber = 85999998888`
- **THEN** o resultado e `"5585999998888"`

#### Scenario: Entrada com formatacao
- **WHEN** `phoneNumber = "(85) 99999-8888"` e `countryCode = "55"`
- **THEN** o resultado e `"5585999998888"`

### Requirement: Normalizacao de telefone bruto
O sistema SHALL fornecer `normalizeRawPhone(raw)` que remove nao-digitos e prefixa `55` quando o resultado nao iniciar com `55`.

#### Scenario: Ja com DDI
- **WHEN** `raw = "+55 85 99999-8888"`
- **THEN** o resultado e `"5585999998888"`

#### Scenario: Sem DDI
- **WHEN** `raw = "85999998888"`
- **THEN** o resultado e `"5585999998888"`

### Requirement: Entrada sem digitos
O sistema SHALL rejeitar entrada sem nenhum digito com `AppError` de validacao (`400`).

#### Scenario: Texto sem numeros
- **WHEN** `raw = "abc"`
- **THEN** lanca erro `400 VALIDATION_ERROR`
