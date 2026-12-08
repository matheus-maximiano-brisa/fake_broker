## Purpose

Permitir responder como contato simulado, registrando a mensagem e entregando-a ao webhook do chatiat-connect.

## Requirements

### Requirement: Responder como contato
`POST /admin/contacts/:id/messages` SHALL registrar uma mensagem `INBOUND` na conversa e acionar `WebhookPort.deliver`, retornando `201` com a mensagem e o `WebhookResult`.

#### Scenario: Resposta com webhook bem-sucedido
- **WHEN** a conversa esta `ATIVA` e o webhook responde `200`
- **THEN** a mensagem e registrada e o resultado indica `delivered = true`

#### Scenario: Webhook falha
- **WHEN** o webhook responde diferente de `200` ou da erro de rede
- **THEN** a mensagem permanece registrada e a resposta traz o status/erro em `webhook`

### Requirement: Bloqueio quando redirecionada
O sistema SHALL responder `409 CONVERSATION_REDIRECTED` e nao registrar nem enviar mensagem quando a conversa estiver `REDIRECIONADA`.

#### Scenario: Conversa redirecionada
- **WHEN** a UI envia resposta para contato com conversa `REDIRECIONADA`
- **THEN** responde `409` e nenhuma mensagem e criada

### Requirement: Validacao do conteudo
O conteudo da resposta SHALL ser texto nao vazio.

#### Scenario: Conteudo vazio
- **WHEN** `content` esta vazio ou so com espacos
- **THEN** responde `400 VALIDATION_ERROR`

### Requirement: Interface de resposta no detalhe
A UI SHALL oferecer campo de resposta no detalhe do contato, desabilitado com aviso quando a conversa estiver `REDIRECIONADA`, e SHALL exibir o resultado do webhook (sucesso, ou status/erro).

#### Scenario: Exibir falha do webhook
- **WHEN** a API retorna `webhook.delivered = false` com `status = 500`
- **THEN** a UI exibe aviso com o status e mantem a mensagem no historico

#### Scenario: Campo bloqueado
- **WHEN** a conversa esta `REDIRECIONADA`
- **THEN** o campo e o botao de enviar ficam desabilitados e o resumo do redirect e exibido
