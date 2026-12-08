## Context

Contratos do Techspec 6.2 (fonte: `chatiat-connect`, a revisar contra o codigo). Rotas na raiz do backend, identicas as do canal real; os caminhos podem diferir das URLs configuradas no cliente, que serao apontadas para o fake via `ROBBU_*_URL`. Autenticacao simulada com token fixo.

## Goals / Non-Goals

**Goals:**
- Aceitar sem alteracao as requisicoes reais do `chatiat-connect` (100% das 3 rotas + login).
- Exercitar o 401 para o fluxo de renovacao de token do cliente.

**Non-Goals:**
- Validacao de negocio de `invenioPrivateToken`, `channel`, `source` (aceitos sem validar).
- Rotacao/invalidade de token por admin (fora do MVP, Techspec 6.1.3).
- Persistencia/regras de dominio (vivem nos servicos de `contacts-conversations`).

## Decisions

**1. Rotas finas.** Cada rota: valida com Zod -> chama servicos via portas -> responde. Nenhuma regra de protocolo/redirect nas rotas.

**2. Login.** Aceita `{Company, Username, Password}` (campos exigidos como string, sem verificar valor) e responde `{access_token: FAKE_TOKEN, token_type: "Bearer"}`. Corpo malformado -> `400`.

**3. `bearer-auth`.** Exige `Authorization: Bearer <FAKE_TOKEN>`; ausente/diferente -> `401` com `{error:{code:"UNAUTHORIZED"}}`. Aplicado a `/api/v1/*` (nao a `/v1/login`, `/admin`, `/health`). Comparacao simples (token fixo).

**4. `/api/v1/message`.** Zod com refinamento: exatamente um entre `text` nao vazio e `templateName`; com template, `text` deve ser `""` e `templateParameters` e permitido; sem template, `templateParameters` proibido. `destination.countryCode`/`phoneNumber` aceitam number ou string. Fluxo: `normalizePhone` -> `ContactsPort.ensureByPhone({phone, name: contact.name})` (se o contato ja existia e `contact.updateIfExists = true` com `contact.name` nao vazio, chama `ContactsPort.updateById(id, {name})`; com `false` ou ausente, o contato existente nao e alterado) -> se template: `TemplatesPort.findByName` (ausente -> `400 TEMPLATE_NOT_FOUND`) e `RenderTemplate` (falta de parametro -> `400`) -> `ConversationsPort.registerOutbound(contactId, {content, templateName})` -> `200 {"status":"sent"}`. Falhas de template nao devem criar contato nem mensagem: renderizar **antes** de `ensureByPhone` e `registerOutbound` (contato pode ja ter sido criado se for resolvido antes — por isso a ordem: template -> contato -> mensagem).

**5. Resolucao de contato em redirect/finish (precedencia).** 1) `hashPessoa` numerico que exista em `findById`; 2) `findByPhone(normalizeRawPhone(PhoneNumber))`. Redirect com contato inexistente: **cria** via `ensureByPhone` com `Name`, `CPFCNPJ`, `Email` e registra o redirect (decisao default para nao quebrar o fluxo de teste). Finish com contato inexistente: `204` no-op (idempotente).

**6. Redirect.** `ConversationSummary` obrigatorio e nao vazio (`400`). Chama `registerRedirect`. Resposta `204` sem corpo. Finish chama `ConversationsPort.finish`, `204`.

**7. Schemas PascalCase** (`Name`, `CPFCNPJ`, `PhoneNumber`, `Email`, `ConversationSummary`) preservados no contrato; mapeados para camelCase internamente. `CPFCNPJ`/`Email` default `""`.

**8. Desenvolvimento paralelo.** Ate o merge dos modulos donos, usar dobles em memoria das portas (arquivo temporario fora de `src/` ou injecao por parametro na fabrica de rotas: `createMessageRouter(deps)` com defaults apontando para os singletons reais). Fabrica com dependencias injetaveis e a forma recomendada.

## Risks / Trade-offs

- [Payload real divergir do Techspec] -> tarefa explicita de conferencia contra `client.py`/`schemas.py` e teste com chamada real do `chatiat-connect`.
- [Ordem das operacoes deixar contato orfao em erro de template] -> renderizar antes de criar contato/mensagem.
- [Redirect criando contato inexistente pode mascarar erro do integrador] -> comportamento documentado e facilmente trocavel por `404`.
- [Ausencia de contrato de erro da Robbu real] -> `chatiat-connect` so depende de 2xx; erros seguem o formato interno.
