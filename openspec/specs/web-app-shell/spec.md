## Purpose

Definir a casca da aplicacao web: navegacao principal, rotas lazy por feature, proxy de desenvolvimento e tratamento centralizado de erros HTTP.

## Requirements

### Requirement: Remocao do scaffold de exemplo
A aplicacao SHALL nao conter a feature `plans` nem referencias a `/api/v1` e `/sso` no proxy ou nas rotas.

#### Scenario: Build limpo
- **WHEN** `npm run build` e executado
- **THEN** compila sem referencias a `features/plans`

### Requirement: Proxy de desenvolvimento para a API administrativa
O servidor de desenvolvimento SHALL encaminhar `/admin/**` para `http://localhost:8080`.

#### Scenario: Chamada administrativa
- **WHEN** a UI chama `GET /admin/contacts` em desenvolvimento
- **THEN** a requisicao e encaminhada ao backend na porta 8080

### Requirement: Navegacao principal
A aplicacao SHALL exibir um layout com menu contendo Contatos, Templates e Configuracoes, e SHALL redirecionar a rota raiz para `/contacts`.

#### Scenario: Abertura da aplicacao
- **WHEN** o usuario acessa `/`
- **THEN** e redirecionado para `/contacts` com o menu visivel

### Requirement: Rotas lazy por feature
A aplicacao SHALL carregar `contacts`, `templates` e `settings` via `loadChildren` a partir de `*.routes.ts` de cada feature.

#### Scenario: Navegar para templates
- **WHEN** o usuario seleciona "Templates"
- **THEN** a rota `/templates` carrega o modulo da feature de forma lazy

### Requirement: Tratamento centralizado de erros HTTP
A aplicacao SHALL exibir notificacao com a mensagem de `error.message` da API em respostas de erro e SHALL propagar um `ApiError` tipado as features.

#### Scenario: Erro de validacao
- **WHEN** a API responde `400` com `{error:{code:"VALIDATION_ERROR",message:"..."}}`
- **THEN** uma notificacao com a mensagem e exibida e o chamador recebe `ApiError` com `code`

#### Scenario: Backend indisponivel
- **WHEN** a requisicao falha por rede
- **THEN** e exibida notificacao informando que o servidor nao esta acessivel
