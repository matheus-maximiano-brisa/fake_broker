## Context

Scaffold Angular 21 com Ion Design System (`@brisanet/ion`), ESLint/Prettier/Husky/Commitlint e Vitest ja configurados. Feature de exemplo `plans` segue `features/<nome>/presentation|domain|data`. A API administrativa fica em `/admin/*` (Techspec 6.8) e e alcancada pelo proxy de desenvolvimento.

## Goals / Non-Goals

**Goals:**
- Shell navegavel com 3 itens de menu e rotas lazy.
- Base HTTP unica (prefixo, tratamento de erro) reutilizada pelas features.
- Pontos de extensao fixos para evitar conflito entre changes de feature.

**Non-Goals:**
- Qualquer tela de dominio (contatos, templates, settings).
- Autenticacao/perfis (nao ha controle de acesso).
- Testes unitarios obrigatorios (RN1).

## Decisions

**1. Rotas lazy com arquivo por feature.** `app.routes.ts` declara `loadChildren` para `features/contacts/contacts.routes`, `features/templates/templates.routes`, `features/settings/settings.routes`; cada arquivo exporta `Routes` com um componente placeholder. A change da feature substitui o conteudo do seu arquivo. Evita editar `app.routes.ts` em paralelo.

**2. Estrutura de feature mantida** (`presentation|domain|data`) por consistencia com o scaffold.

**3. `ApiService` fino sobre `HttpClient`** com `get/post/put/delete` e base `'/admin'`; sem estado. O proxy encaminha `/admin/**`. `proxy-p.json` removido/alinhado se redundante.

**4. Erros.** Interceptor traduz `{error:{code,message}}` em notificacao Ion (toast) e relanca o erro tipado `ApiError` para a feature tratar casos especificos (ex.: `409` em resposta bloqueada).

**5. Utilitarios em `shared/`.** `formatDateTime(iso)` e `formatPhone(e164)` (somente exibicao; o valor enviado ao backend permanece livre e o servidor normaliza).

## Risks / Trade-offs

- [Mudancas no `core/`/`shared/` por varias features] -> congelados nesta change; ajustes aditivos via PR pequeno.
- [API do Ion mudar entre versoes] -> usar somente componentes ja usados no scaffold.
