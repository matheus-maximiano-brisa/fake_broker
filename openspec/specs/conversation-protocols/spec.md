## Purpose

Controlar a conversa de cada contato: protocolos abertos sob demanda, encerramento, redirecionamento para atendimento humano e historico de mensagens.
## Requirements
### Requirement: Conversa 1:1 com estados
Todo contato SHALL possuir exatamente uma conversa com status `ATIVA` ou `REDIRECIONADA`, inicialmente `ATIVA`.

#### Scenario: Conversa criada com o contato
- **WHEN** um contato e criado por qualquer caminho
- **THEN** existe uma conversa `ATIVA` associada

### Requirement: Protocolo aberto sob demanda
`registerOutbound` SHALL abrir um protocolo `ABERTO` quando nao houver protocolo aberto na conversa e SHALL registrar a mensagem `OUTBOUND` vinculada a ele.

#### Scenario: Primeira mensagem
- **WHEN** `registerOutbound` e chamado em conversa sem protocolo aberto
- **THEN** cria protocolo `ABERTO` e grava a mensagem com seu `protocol_id`

#### Scenario: Protocolo ja aberto
- **WHEN** ja ha protocolo `ABERTO`
- **THEN** reutiliza-o sem criar outro

#### Scenario: Novo protocolo apos encerramento
- **WHEN** o protocolo foi `ENCERRADO` e nova mensagem de saida e registrada
- **THEN** um novo protocolo `ABERTO` e criado

### Requirement: Encerramento de protocolo
O sistema SHALL encerrar um protocolo via `POST /admin/protocols/:id/close`, definindo `ENCERRADO` e `closed_at`, e SHALL implementar `finish(contactId)` encerrando todos os protocolos abertos de forma idempotente.

#### Scenario: Encerrar pela UI
- **WHEN** `POST /admin/protocols/5/close` e chamado para protocolo `ABERTO`
- **THEN** o protocolo passa a `ENCERRADO`

#### Scenario: Protocolo ja encerrado
- **WHEN** o protocolo ja esta `ENCERRADO`
- **THEN** responde `200` sem alterar `closed_at`

#### Scenario: finish sem protocolos abertos
- **WHEN** `finish(contactId)` e chamado sem protocolos abertos
- **THEN** retorna `{closed: 0}` sem erro

### Requirement: Redirecionamento para humano
`registerRedirect(contactId, summary)` SHALL definir a conversa como `REDIRECIONADA` e persistir o resumo, que SHALL ser visivel no detalhe do contato.

#### Scenario: Redirect registrado
- **WHEN** `registerRedirect(1, "Cliente quer cancelar")` e chamado
- **THEN** a conversa fica `REDIRECIONADA` e o detalhe exibe o resumo

### Requirement: Remover redirecionamento e encerrar conversa
`POST /admin/contacts/:id/redirect/clear` SHALL, de forma atomica, definir a conversa como `ATIVA`, limpar o resumo e encerrar os protocolos abertos.

#### Scenario: Limpar redirect
- **WHEN** a conversa esta `REDIRECIONADA` com protocolo `ABERTO`
- **THEN** passa a `ATIVA` e o protocolo a `ENCERRADO`

#### Scenario: Conversa ja ativa
- **WHEN** a conversa ja esta `ATIVA`
- **THEN** responde `200` e encerra eventuais protocolos abertos

### Requirement: Historico de mensagens
`GET /admin/contacts/:id/messages` SHALL retornar as mensagens da conversa em ordem cronologica com `direction`, `content`, `templateName`, `protocolId`, `createdAt` e `media` (`{id, kind, mimeType, sizeBytes, durationMs}` ou `null` quando a mensagem nao tem midia).

#### Scenario: Ordem cronologica
- **WHEN** ha mensagens INBOUND e OUTBOUND
- **THEN** sao retornadas ordenadas por `createdAt` crescente

#### Scenario: Mensagem com midia
- **WHEN** a conversa tem uma mensagem de audio
- **THEN** ela vem com `content = "[arquivo]"` e `media.kind = AUDIO` com `durationMs`, e as mensagens de texto vem com `media = null`

