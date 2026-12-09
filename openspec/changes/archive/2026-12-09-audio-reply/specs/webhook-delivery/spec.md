## MODIFIED Requirements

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
