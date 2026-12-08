## Context

Techspec 6.4: webhook de saida com body `{contact:{id,name,document,channel:{phone,email}}, message, file:""}`, header `Authorization` = segredo, timeout default 10 s. `settings(key PK, value)` ja existe, com seed do env feito na `server-foundation`. `WebhookPort.deliver(contactId, message)` e a porta consumida por `contacts-conversations`.

## Goals / Non-Goals

**Goals:**
- Entrega do webhook com resultado informativo e sem excecoes.
- Configuracao editavel e persistida.

**Non-Goals:**
- Simular automaticamente o redirect quando o webhook responder != 200 (PRD 5.4: a definir; apenas exibir).
- Retentativas, filas, assinatura HMAC, anexos.

## Decisions

**1. `deliver` nunca lanca.** Retorna `WebhookResult`: `skipped: 'REDIRECIONADA'` se a conversa estiver redirecionada (sem chamada HTTP), `skipped: 'NO_URL'` se nao houver URL, `{delivered:true,status:200}` em 200, `{delivered:false,status}` em outro status, `{delivered:false,error}` em falha de rede/timeout. A guarda de redirect e repetida aqui por seguranca (Techspec 4.2: guarda em `webhook.service`), mesmo que o chamador tambem valide.

**2. Leitura de contato/conversa.** Para ficar independente da change de contatos, o `webhook.service` usa um repositorio de leitura proprio e minimo (`webhook-context.repository.ts`: `SELECT` de contato + status da conversa por `contactId`). Evita importar servicos do outro modulo e elimina dependencia circular. Alternativa descartada: usar `ContactsPort` (nao expoe status da conversa).

**3. Body.** `contact.id = String(contact.id)` (hashPessoa), `document`/`email` vazios por padrao, `channel.phone` = telefone normalizado, `file: ""`. `Authorization: <segredo>` sem prefixo, apenas quando configurado; `Content-Type: application/json`.

**4. Timeout** via `AbortSignal.timeout(WEBHOOK_TIMEOUT_MS)` (default 10000, env opcional).

**5. Settings API.** `GET /admin/settings/webhook` -> `{url, secretConfigured, secret}` (uso local; segredo retornado em claro para edicao simples). `PUT` valida URL `http(s)` (ou vazia para desabilitar) e salva; segredo opcional. Chaves `webhook_url`, `webhook_secret`.

**6. Frontend.** Formulario simples (URL, segredo, salvar) com feedback e botao opcional "Testar" fora do MVP.

## Risks / Trade-offs

- [Segredo exibido em claro na UI] -> aceitavel: ferramenta local, sem multiusuario.
- [Duplicacao de SELECT de contato] -> consulta minima e isolada; troca por `ContactsPort` ampliada possivel depois.
- [Alvo do webhook inacessivel trava a UI] -> timeout curto e resultado de erro devolvido.
