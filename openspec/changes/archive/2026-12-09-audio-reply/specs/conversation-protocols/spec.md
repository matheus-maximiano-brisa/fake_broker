## MODIFIED Requirements

### Requirement: Historico de mensagens
`GET /admin/contacts/:id/messages` SHALL retornar as mensagens da conversa em ordem cronologica com `direction`, `content`, `templateName`, `protocolId`, `createdAt` e `media` (`{id, kind, mimeType, sizeBytes, durationMs}` ou `null` quando a mensagem nao tem midia).

#### Scenario: Ordem cronologica
- **WHEN** ha mensagens INBOUND e OUTBOUND
- **THEN** sao retornadas ordenadas por `createdAt` crescente

#### Scenario: Mensagem com midia
- **WHEN** a conversa tem uma mensagem de audio
- **THEN** ela vem com `content = "[arquivo]"` e `media.kind = AUDIO` com `durationMs`, e as mensagens de texto vem com `media = null`
