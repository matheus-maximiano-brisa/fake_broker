## Purpose

Gerenciar contatos simulados (CRUD, filtros e detalhe) pela API administrativa e pela UI, expondo a porta de contatos usada pela API Robbu.

## Requirements

### Requirement: CRUD de contatos
O sistema SHALL expor `GET/POST /admin/contacts` e `GET/PUT/DELETE /admin/contacts/:id` com `name` e `phone` obrigatorios e `document` e `email` opcionais (padrao vazio).

#### Scenario: Criar contato
- **WHEN** `POST /admin/contacts` recebe `{name:"Maria", phone:"(85) 99999-8888"}`
- **THEN** responde `201`, grava `phone = "5585999998888"` e cria a conversa `ATIVA` associada

#### Scenario: Telefone duplicado
- **WHEN** ja existe contato com o mesmo telefone normalizado
- **THEN** responde `409` com `code = PHONE_CONFLICT`

#### Scenario: Remover contato
- **WHEN** `DELETE /admin/contacts/:id` e chamado
- **THEN** remove o contato e, em cascata, conversa, protocolos e mensagens

### Requirement: Filtros de listagem
`GET /admin/contacts` SHALL aceitar `name`, `phone` e `id`, combinando-os por AND.

#### Scenario: Filtrar por nome parcial
- **WHEN** `name=mar` e informado
- **THEN** retorna contatos cujo nome contem "mar" sem diferenciar maiusculas

#### Scenario: Filtrar por ID
- **WHEN** `id=3`
- **THEN** retorna apenas o contato de ID 3

### Requirement: Detalhe do contato
`GET /admin/contacts/:id` SHALL retornar os dados do contato, o status da conversa, o resumo de redirect (se houver) e os protocolos.

#### Scenario: Contato inexistente
- **WHEN** o id nao existe
- **THEN** responde `404 CONTACT_NOT_FOUND`

### Requirement: Porta de contatos
O servico SHALL implementar `ContactsPort` (`findById`, `findByPhone`, `ensureByPhone`, `updateById`).

#### Scenario: updateById altera dados
- **WHEN** `updateById(1, {name:"Maria Silva"})` e chamado
- **THEN** o nome do contato e atualizado, o telefone e mantido e o registro atualizado e retornado

#### Scenario: updateById ignora campos ausentes
- **WHEN** `updateById(1, {})` e chamado
- **THEN** nenhum dado e alterado

#### Scenario: ensureByPhone cria
- **WHEN** `ensureByPhone({phone:"5585999998888", name:"Maria"})` e chamado sem contato existente
- **THEN** cria contato e conversa e retorna `created = true`

#### Scenario: ensureByPhone reutiliza
- **WHEN** o contato ja existe
- **THEN** retorna o existente com `created = false` sem alterar seus dados

### Requirement: Telas de lista e formulario de contatos
A UI SHALL listar contatos com filtros por nome, telefone e ID e permitir criar, editar e remover (com confirmacao).

#### Scenario: Abrir detalhe
- **WHEN** o usuario seleciona um contato na lista
- **THEN** navega para a tela de detalhe do contato
