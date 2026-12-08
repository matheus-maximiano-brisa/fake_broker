## Purpose

Simular as rotas Robbu de redirecionamento para atendimento humano e de encerramento de conversa.

## Requirements

### Requirement: Contrato do redirect
`POST /api/v1/redirect` SHALL aceitar corpo plano `{hashPessoa, Name, CPFCNPJ, PhoneNumber, Email, ConversationSummary}` (PascalCase), com `ConversationSummary` obrigatorio e nao vazio, e responder `204` sem corpo.

#### Scenario: Redirect valido
- **WHEN** o cliente envia o payload com resumo
- **THEN** responde `204` e a conversa do contato fica `REDIRECIONADA` com o resumo registrado

#### Scenario: Resumo vazio
- **WHEN** `ConversationSummary` e vazio ou ausente
- **THEN** responde `400 VALIDATION_ERROR`

### Requirement: Contrato do finish
`POST /api/v1/finish` SHALL aceitar corpo plano `{hashPessoa, Name, CPFCNPJ, PhoneNumber, Email}` sem `ConversationSummary` e responder `204` apos encerrar os protocolos abertos do contato.

#### Scenario: Finish valido
- **WHEN** o contato tem protocolo `ABERTO`
- **THEN** responde `204` e o protocolo passa a `ENCERRADO`

#### Scenario: Finish idempotente
- **WHEN** nao ha protocolos abertos
- **THEN** responde `204` sem erro

### Requirement: Resolucao do contato em redirect e finish
O sistema SHALL localizar o contato primeiro por `hashPessoa` (ID existente) e, na ausencia, por `PhoneNumber` normalizado (remover nao-digitos e prefixar `55` se necessario).

#### Scenario: Localizado por hashPessoa
- **WHEN** `hashPessoa` corresponde a um ID existente
- **THEN** o contato e esse, independentemente do `PhoneNumber`

#### Scenario: Localizado por telefone
- **WHEN** `hashPessoa` nao corresponde a nenhum contato e o telefone corresponde
- **THEN** o contato e o do telefone

### Requirement: Contato inexistente
Em redirect, contato nao localizado SHALL ser criado a partir de `Name`, `PhoneNumber`, `CPFCNPJ` e `Email` antes de redirecionar; em finish, SHALL responder `204` sem efeito.

#### Scenario: Redirect para contato novo
- **WHEN** nenhum contato e localizado
- **THEN** contato e conversa sao criados e a conversa fica `REDIRECIONADA`

#### Scenario: Finish para contato inexistente
- **WHEN** nenhum contato e localizado
- **THEN** responde `204` sem criar nada

### Requirement: Autenticacao das rotas
Redirect e finish SHALL exigir Bearer valido, caso contrario `401`.

#### Scenario: Sem Bearer
- **WHEN** `POST /api/v1/finish` e chamado sem token
- **THEN** responde `401`
