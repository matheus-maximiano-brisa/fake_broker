## Purpose

Simular o envio de mensagens da API Robbu (`/api/v1/message`) com texto ou template, criando contato e protocolo conforme necessario.

## Requirements

### Requirement: Contrato do envio de mensagem
`POST /api/v1/message` SHALL aceitar `text`, `templateName`, `templateParameters[{parameterName,parameterValue}]`, `destination{countryCode,phoneNumber}`, `contact{name,updateIfExists}`, `invenioPrivateToken`, `channel` e `source{countryCode,phoneNumber,prospect}` em camelCase, aceitando `invenioPrivateToken`, `channel` e `source` sem validacao de negocio.

#### Scenario: Requisicao real do chatiat-connect
- **WHEN** o cliente envia o payload de template do Techspec 6.2
- **THEN** responde `200 {"status":"sent"}`

### Requirement: Texto livre ou template, mutuamente exclusivos
A rota SHALL exigir exatamente um entre `text` nao vazio e `templateName`; com template, `text` SHALL ser vazio; `templateParameters` SHALL ser permitido somente com template.

#### Scenario: Ambos informados
- **WHEN** `text = "oi"` e `templateName = "x"`
- **THEN** responde `400 VALIDATION_ERROR`

#### Scenario: Nenhum informado
- **WHEN** `text = ""` e nao ha `templateName`
- **THEN** responde `400 VALIDATION_ERROR`

#### Scenario: Parametros sem template
- **WHEN** ha `templateParameters` e `templateName` ausente
- **THEN** responde `400 VALIDATION_ERROR`

### Requirement: Resolucao do contato por telefone
A rota SHALL normalizar `destination` (`countryCode` + `phoneNumber`); se o contato existir, a mensagem SHALL entrar na sua conversa, senao um contato novo com `contact.name` SHALL ser criado antes.

#### Scenario: Contato existente
- **WHEN** ja existe contato `5585999998888`
- **THEN** a mensagem e registrada na conversa dele e nenhum contato e criado

#### Scenario: Contato novo
- **WHEN** nao existe contato para o telefone
- **THEN** contato e conversa sao criados e a mensagem registrada

#### Scenario: Atualizar contato existente
- **WHEN** o contato existe, `contact.updateIfExists = true` e `contact.name = "Maria Silva"`
- **THEN** o nome do contato e atualizado e a mensagem e registrada

#### Scenario: Nao atualizar contato existente
- **WHEN** o contato existe e `updateIfExists` e `false` ou ausente
- **THEN** os dados do contato permanecem inalterados

### Requirement: Registro da mensagem de saida
A rota SHALL registrar mensagem `OUTBOUND` com o texto livre, ou com o texto do template renderizado e `templateName`, abrindo protocolo quando nao houver aberto.

#### Scenario: Envio por template
- **WHEN** o template `confirmacao_inicial` ("Ola {{Coringa1}}") e enviado com `Coringa1 = Maria`
- **THEN** a mensagem registrada tem `content = "Ola Maria"` e `templateName = "confirmacao_inicial"`

#### Scenario: Primeira mensagem abre protocolo
- **WHEN** nao ha protocolo aberto
- **THEN** um protocolo `ABERTO` e criado

### Requirement: Erros de template sem efeitos colaterais
Template inexistente SHALL resultar em `400 TEMPLATE_NOT_FOUND` e parametro faltante em `400`; em ambos os casos nenhum contato ou mensagem SHALL ser criado.

#### Scenario: Template inexistente
- **WHEN** `templateName` nao esta cadastrado
- **THEN** responde `400 TEMPLATE_NOT_FOUND` e nada e persistido

#### Scenario: Parametro faltante
- **WHEN** o texto exige `{{Coringa2}}` e ele nao foi enviado
- **THEN** responde `400` e nada e persistido
