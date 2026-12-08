## Purpose

Simular a autenticacao da API Robbu: login e validacao do token Bearer nas rotas protegidas.

## Requirements

### Requirement: Login simulado
`POST /v1/login` SHALL aceitar `{Company, Username, Password}` sem validar os valores e responder `200 {"access_token":"<FAKE_TOKEN>","token_type":"Bearer"}`.

#### Scenario: Login bem-sucedido
- **WHEN** o cliente envia credenciais quaisquer
- **THEN** recebe o token fixo e `token_type = Bearer`

#### Scenario: Corpo malformado
- **WHEN** faltam `Company`, `Username` ou `Password`
- **THEN** responde `400 VALIDATION_ERROR`

### Requirement: Validacao do Bearer
As rotas `/api/v1/*` SHALL exigir `Authorization: Bearer <FAKE_TOKEN>` e SHALL responder `401` caso o header esteja ausente ou o token seja diferente.

#### Scenario: Sem token
- **WHEN** `POST /api/v1/message` e chamado sem `Authorization`
- **THEN** responde `401`

#### Scenario: Token invalido
- **WHEN** o token difere de `FAKE_TOKEN`
- **THEN** responde `401`

#### Scenario: Token valido
- **WHEN** o token e `FAKE_TOKEN`
- **THEN** a requisicao segue para a rota

### Requirement: Rotas fora da autenticacao Bearer
`/v1/login`, `/admin/*` e `/health` SHALL NOT exigir Bearer.

#### Scenario: Login sem Bearer
- **WHEN** `POST /v1/login` e chamado sem `Authorization`
- **THEN** a requisicao e processada normalmente
