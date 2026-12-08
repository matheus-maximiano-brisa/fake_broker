## Why

O scaffold Angular em `web/` ainda contem a feature de exemplo `plans` e um `proxy.json` apontando para `/api/v1` e `/sso`. Antes de implementar as telas de contatos, templates e configuracao, e preciso limpar o scaffold, apontar o proxy para `/admin` e fixar o shell de navegacao e a infraestrutura HTTP, para que as features sejam desenvolvidas em paralelo sem tocar em arquivos comuns.

## What Changes

- Remover `features/plans` e referencias (rotas, menu, mocks).
- Atualizar `proxy.json` para `/admin/**` -> `http://localhost:8080`.
- Criar layout principal (menu: Contatos, Templates, Configuracoes) com Ion Design System.
- Definir `app.routes.ts` com rotas **lazy** apontando para `features/contacts`, `features/templates`, `features/settings`, cada uma com `*.routes.ts` stub (so a change da feature preenche).
- Criar `core/` : `ApiService` base (prefixo `/admin`), interceptor de erro com notificacao (Ion), modelo de erro `{error:{code,message}}`.
- Criar `shared/` com utilitarios comuns (formatacao de data/hora, mascara de telefone de exibicao).
- Pagina inicial redireciona para `/contacts`.

## Capabilities

### New Capabilities
- `web-app-shell`: layout, navegacao, roteamento lazy por feature, infraestrutura HTTP/erros e proxy de desenvolvimento.

### Modified Capabilities

## Impact

- `web/` apenas (proxy.json, `src/app/app.routes.ts`, `core/`, `shared/`, remocao de `features/plans`).
- Independente de `server-foundation` para ser construida; a integracao real exige o servidor rodando.
- Todas as changes de tela (`templates-module`, `contacts-conversations`, `webhook-settings`) dependem desta. Arquivos congelados: `app.routes.ts`, `core/**`, `shared/**`, layout.
