## 1. Backend - persistencia

- [x] 1.1 Implementar `contact.repository.ts` (CRUD, filtros, busca por phone)
- [x] 1.2 Implementar `conversation.repository.ts`, `protocol.repository.ts` e `message.repository.ts`
- [x] 1.3 Criar `schemas/contact.schema.ts` e `schemas/contact-message.schema.ts` (Zod; telefone normalizado via `shared/phone.ts`)

## 2. Backend - servicos

- [x] 2.1 Implementar `contact.service.ts` (CRUD transacional com conversa, `ContactsPort` incluindo `updateById`)
- [x] 2.2 Implementar `conversation.service.ts` (`registerOutbound`, `registerRedirect`, `finish`, `clearRedirect`, `closeProtocol`)
- [x] 2.3 Implementar `message.service.ts` (historico e `replyAsContact` com guarda de redirect e `WebhookPort`)
- [x] 2.4 Garantir transacoes (`db.transaction`) em criacao de contato e `clearRedirect`

## 3. Backend - HTTP

- [x] 3.1 Preencher `http/admin/contacts.routes.ts` (CRUD, `/messages` GET/POST, `/redirect/clear`)
- [x] 3.2 Preencher `http/admin/conversations.routes.ts` (`POST /admin/protocols/:id/close`)
- [x] 3.3 Verificar com `curl` os cenarios dos 3 specs (usando duble de `WebhookPort` se o modulo real nao estiver integrado)

## 4. Frontend

- [x] 4.1 Criar `features/contacts/data` e `domain` (servicos e modelos)
- [x] 4.2 Criar lista com filtros nome/telefone/ID e remocao com confirmacao
- [x] 4.3 Criar formulario criar/editar contato
- [x] 4.4 Criar detalhe: dados, historico estilo chat, protocolos com "Encerrar", botao atualizar
- [x] 4.5 Implementar resposta como contato com bloqueio, resumo do redirect e exibicao do resultado do webhook
- [x] 4.6 Implementar "Remover redirecionamento e encerrar conversa"
- [x] 4.7 Preencher `contacts.routes.ts`

## 5. Verificacao

- [x] 5.1 `lint` e `build` de `server/` e `web/` sem erros
- [x] 5.2 Fluxo manual: criar contato -> resposta -> encerrar protocolo -> limpar redirect
