## Context

DDL ja existe (`contacts`, `conversations` UNIQUE por contato, `protocols`, `messages`). Regras do PRD 1 e 3 e Techspec 4.2, 6.3, 6.4, 6.5, 6.7, 6.8. `contracts.ts` define `ContactsPort`, `ConversationsPort` e `WebhookPort`.

## Goals / Non-Goals

**Goals:**
- Implementar integralmente as portas `ContactsPort` e `ConversationsPort` para o `robbu-api`.
- Manter regras de protocolo/redirect concentradas em `conversation.service` (guarda de redirect).
- UI completa de contatos/detalhe.

**Non-Goals:**
- Envio HTTP do webhook (`webhook-settings`).
- Rotas Robbu (`robbu-api`).
- Anexos (`file` fica vazio).

## Decisions

**1. Contato cria conversa na mesma transacao** (`db.transaction`). `ensureByPhone` e idempotente por `phone` normalizado (UNIQUE); retorna `{contact, created}`. Em `PUT`, mudar `phone` revalida unicidade (`409 PHONE_CONFLICT`).

**2. Protocolo por demanda.** `registerOutbound`: se nao ha protocolo `ABERTO`, cria; grava mensagem `OUTBOUND` com `protocol_id`. Se a conversa estiver `REDIRECIONADA`, a mensagem de saida **ainda e registrada** (API Robbu simulada nao bloqueia envio do sistema) — premissa a confirmar; apenas o webhook e a resposta da UI sao bloqueados.

**3. Mensagem INBOUND** (`/admin/contacts/:id/messages`): valida estado (`409 CONVERSATION_REDIRECTED` se `REDIRECIONADA`); associa ao protocolo `ABERTO` mais recente (sem protocolo -> `protocol_id` nulo, nao abre protocolo: protocolo so nasce por mensagem de saida, PRD 3.2); registra e chama `WebhookPort.deliver(contactId, content)`; a mensagem permanece mesmo com falha. Resposta HTTP: `201 { message, webhook: WebhookResult }`.

**4. Redirect.** `registerRedirect(contactId, summary)`: status `REDIRECIONADA`, grava `redirect_summary`, nao encerra protocolos. Nao cria contato (quem cria quando inexistente e o chamador `robbu-api` via `ensureByPhone`).

**5. Finish idempotente.** Encerra protocolos `ABERTO` (`closed_at`), retorna `{closed: n}`; zero protocolos nao e erro.

**6. `redirect/clear`.** Em transacao: status `ATIVA`, limpa `redirect_summary` (o resumo antigo continua visivel nas mensagens/UI? decisao: preservar historico do resumo como mensagem de sistema nao e necessario; o resumo fica visivel enquanto redirecionada) e encerra protocolos abertos.

**7. Listagem com filtros** `name` (LIKE), `phone` (LIKE sobre digitos), `id` (igualdade), combinados por AND. Sem paginacao no MVP.

**8. Erros** via `AppError`: `404 CONTACT_NOT_FOUND`, `404 PROTOCOL_NOT_FOUND`, `409`. Servicos exportam singletons.

**9. Frontend.** `features/contacts`: lista (filtros), formulario, detalhe (cabecalho com status da conversa, historico estilo chat, painel de protocolos com "Encerrar", caixa de resposta desabilitada quando `REDIRECIONADA` com aviso e resumo, botao "Remover redirecionamento e encerrar conversa"). Resultado do webhook exibido apos enviar (sucesso/erro com status). Atualizacao por refresh manual/recarga apos acao (sem polling no MVP).

## Risks / Trade-offs

- [Dependencia circular contatos <-> webhook] -> `WebhookPort` somente por tipo em `contracts.ts`; duble local no desenvolvimento.
- [Ausencia de polling: mensagens vindas da API Robbu nao aparecem sozinhas] -> botao "Atualizar" no detalhe; polling opcional futuro.
- [Mensagem OUTBOUND em conversa redirecionada] -> comportamento documentado; ajustar se o canal real bloquear.
