# Web — Angular Boilerplate

Boilerplate Angular robusto, escalável e orientado a boas práticas, desenvolvido pela Brisanet.

## Tecnologias

- **Angular 21**: Signals, Standalone Components e as últimas novidades do framework.
- **TypeScript** com Strict Mode habilitado.
- **Ion Design System** (`@brisanet/ion`): biblioteca de componentes UI da Brisanet.
- **Vitest**: testes unitários rápidos e confiáveis.
- **ESLint + Prettier**: padronização e formatação de código.
- **Husky + Commitlint**: hooks de git para garantir padrão de commits.

## Pré-requisitos

- Node.js v18+
- npm

## Instalação

```bash
npm install
```

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm start` | Inicia o servidor de desenvolvimento em `http://localhost:4200/` |
| `npm run build` | Gera o build de produção |
| `npm test` | Executa os testes unitários |
| `npm run test:watch` | Executa os testes em modo watch |
| `npm run lint` | Analisa o código com ESLint |
| `npm run format` | Formata o código com Prettier |

## Estrutura de diretórios

```
src/
  app/
    core/               # Código global: guards, interceptors, layouts, services e pages de autenticação
    features/           # Features do domínio (Clean Architecture)
      <feature>/
        application/    # Use cases e lógica de aplicação
        domain/         # Entidades, interfaces e regras de negócio
        infrastructure/ # Implementações de repositórios e serviços externos
        presentation/   # Componentes, páginas e lógica de UI
    shared/             # Recursos reutilizáveis entre features
      components/       # Componentes genéricos (bn-crud, notify-modal, page-action)
      infrastructure/   # Repositórios base compartilhados
      utils/            # Utilitários e helpers
```

### Onde colocar o código?

| Pasta | Quando usar |
|---|---|
| `core/` | Código global, que deve existir uma única vez e é necessário para a app funcionar |
| `shared/` | Código reutilizável, sem regra de negócio específica, que qualquer feature pode usar sem adaptação |
| `features/` | Código de um domínio específico que existe por causa de uma funcionalidade concreta |

## Proxy de desenvolvimento

`proxy.json` encaminha `/admin/**` para `http://localhost:8080` (backend). O `ApiService` (`core/api.service.ts`) usa o prefixo `/admin`; erros HTTP sao convertidos em `ApiError` (`core/http/api-error.ts`) pelo `errorInterceptor`, com notificacao Ion.

## Shell e rotas

`app.routes.ts` redireciona `/` para `/contacts` e carrega por `loadChildren` as features `contacts`, `templates` e `settings` a partir de `features/<feature>/<feature>.routes.ts`. O menu lateral e derivado de `data.title/icon` dessas rotas.

## Ownership de arquivos

- Congelados (nao editar nas changes de feature): `app.routes.ts`, `app.config.ts`, `core/**`, `shared/**` e o layout. Ajustes devem ser aditivos e em PR pequeno.
- Cada feature edita somente a propria pasta `features/<feature>/`, comecando pelo `<feature>.routes.ts` (hoje um stub com componente placeholder).
- Utilitarios compartilhados: `formatDateTime` e `formatPhone` em `shared/utils`.

## Padrão de commits

Este projeto utiliza [Conventional Commits](https://www.conventionalcommits.org/).

| Tipo | Descrição |
|---|---|
| `feat` | Nova funcionalidade |
| `fix` | Correção de bug |
| `docs` | Alterações apenas em documentação |
| `style` | Formatação, sem alteração de lógica |
| `refactor` | Refatoração sem novo comportamento |
| `perf` | Melhoria de performance |
| `test` | Adição ou correção de testes |
| `chore` | Tarefas de build, dependências ou ferramentas auxiliares |
