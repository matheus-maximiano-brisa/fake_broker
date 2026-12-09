## Purpose

Entregar ao chatiat-connect, via webhook configurado, as mensagens enviadas pelo contato simulado, sem nunca lancar excecao.
## Requirements
### Requirement: Envio do webhook de mensagem
`WebhookPort.deliver(contactId, message, file?)` SHALL enviar `POST` JSON para a URL configurada com `{contact:{id,name,document,channel:{phone,email}}, message, file}`, onde `contact.id` e o ID do contato como string e `file` e a URL assinada da midia quando informada, ou `""` quando nao houver midia.

#### Scenario: Entrega com sucesso
- **WHEN** a conversa esta `ATIVA` e o destino responde `200`
- **THEN** retorna `{delivered:true, status:200}` e o body enviado contem os campos do contrato

#### Scenario: Campos opcionais vazios
- **WHEN** o contato nao tem `document` nem `email`
- **THEN** o body envia strings vazias nesses campos

#### Scenario: Mensagem de texto
- **WHEN** `deliver` e chamado sem `file`
- **THEN** o body envia `file: ""`

#### Scenario: Mensagem com midia
- **WHEN** `deliver` e chamado com `message = "[arquivo]"` e `file = "http://fake-broker-server:8080/v2/file/<id>?exp=..&sig=.."`
- **THEN** o body envia exatamente esses valores em `message` e `file`

### Requirement: Header de autorizacao
O envio SHALL incluir `Authorization` igual ao segredo configurado quando houver segredo, e SHALL omiti-lo quando nao houver.

#### Scenario: Com segredo
- **WHEN** o segredo e `abc123`
- **THEN** a requisicao contem `Authorization: abc123`

#### Scenario: Sem segredo
- **WHEN** o segredo esta vazio
- **THEN** nenhum header `Authorization` e enviado

### Requirement: Interrupcao quando redirecionada
O envio SHALL ser omitido quando a conversa estiver `REDIRECIONADA`.

#### Scenario: Conversa redirecionada
- **WHEN** `deliver` e chamado para conversa `REDIRECIONADA`
- **THEN** nenhuma requisicao HTTP e feita e retorna `{delivered:false, skipped:"REDIRECIONADA"}`

### Requirement: Resultado sem excecao
`deliver` SHALL nunca lancar; SHALL retornar o status HTTP quando diferente de 200 e a descricao do erro em falha de rede ou timeout (padrao 10 s).

#### Scenario: Resposta nao 200
- **WHEN** o destino responde `500`
- **THEN** retorna `{delivered:false, status:500}`

#### Scenario: Timeout
- **WHEN** o destino nao responde dentro do limite
- **THEN** retorna `{delivered:false, error:<descricao>}`

#### Scenario: URL nao configurada
- **WHEN** a URL esta vazia
- **THEN** retorna `{delivered:false, skipped:"NO_URL"}` sem chamada HTTP

