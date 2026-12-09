---
name: fake-broker-web
description: Padrões de implementação do front do fake_broker (Angular 21 standalone + signals + Ion Design System) em web/. Ler antes de criar ou alterar features, telas, serviços HTTP, rotas ou componentes no web, para seguir a estrutura features/<x>/{domain,data,presentation} e as convenções Angular do projeto.
---

# fake_broker — padrões do web

Leia antes: **fake-broker-projeto** (ownership) e **fake-broker-dominio** (regras). Regras Angular detalhadas: `web/.agent/rules/angular.md`.

> **Atenção:** a skill `web/.claude/skills/criar-crud` descreve uma estrutura de boilerplate (`application/`, `infrastructure/`, `bn-crud`, `BaseHttpRepository`) que **não existe** neste projeto. Para novas features siga **esta** skill e use as features existentes (`templates` é o melhor modelo de CRUD) como referência.

## Estrutura de uma feature

```
src/app/features/<feature>/
  <feature>.routes.ts          # export const <FEATURE>_ROUTES: Routes (lazy loadComponent)
  domain/<x>.model.ts          # interfaces, tipos, funções puras
  data/<x>.service.ts          # @Injectable providedIn root, usa ApiService
  presentation/<tela>/<tela>.component.{ts,html,scss}
```

Exemplos: `features/templates` (lista + formulário), `features/contacts` (lista, formulário, detalhe com chat, gravação de áudio e anexos), `features/settings` (`pages/` em vez de `presentation/`).

Registrar feature nova: adicionar uma entrada com `data: { title, icon, subtitle }` e `loadChildren` em `app.routes.ts` (arquivo congelado — alteração aditiva e avisar). O menu lateral é derivado dessas entradas.

Aliases de import (`tsconfig.json`): `@app/*`, `@core/*`, `@shared/*`, `@features/*`, `@env/*`. Dentro da própria feature use imports relativos.

## Camada de dados

- Sempre via `ApiService` (`@core/api.service`): `get/post/put/delete<T>(path, ...)`. Ele prefixa `/admin`; passe `'contacts'`, não `'/admin/contacts'`. Query via `params` (valores vazios/nulos são descartados).
- Services retornam `Observable<T>` (sem `async/await`); modelos em `domain/` espelham o JSON do server (ver `docs/routas.md`).
- Erros HTTP: o `errorInterceptor` (global) já exibe notificação Ion e propaga `ApiError(status, code, message, details)`. Nos `subscribe`, trate apenas o estado local (`error: () => this.loading.set(false)`); **não** duplique a notificação de erro.
- Sucesso: avise com `IonNotificationService.success(titulo, mensagem)`.
- Corpo binário: passe o `Blob`/`File` direto ao `api.post` (ex.: `contactService.sendMedia`, `kind` na query).
- Erro esperado que não deve notificar (ex.: checar se um arquivo existe): use um `HttpClient` criado sobre `HttpBackend`, que ignora os interceptors, dentro do service da feature (ver `contactService.mediaExists`). Não use `fetch` direto nem altere o `errorInterceptor`.

## Componentes (padrão obrigatório)

- Standalone (sem `standalone: true` explícito), `ChangeDetectionStrategy.OnPush`, `templateUrl`/`styleUrl` relativos (SCSS).
- Seletor `app-<nome>`; arquivos `kebab-case` com sufixo `.component.ts`; classe `PascalCaseComponent`.
- Injeção com `inject()` em campos `private readonly`; membros usados no template são `protected readonly`.
- Estado local com `signal`, derivado com `computed`; atualizar com `set/update` (nunca `mutate`).
- Template: control flow nativo (`@if`, `@for`, `@switch`), sem `*ngIf/*ngFor`, sem `ngClass/ngStyle` (use `[class.x]`, `[style.x]`), sem arrow functions.
- Formulários: preferencialmente Reactive Forms; o projeto hoje também usa `FormsModule` com `[(value)]` de signals do Ion em formulários simples — siga o estilo da feature vizinha.
- `host: {}` no decorator em vez de `@HostBinding/@HostListener`; `input()/output()` em vez de decorators.
- Acessibilidade: passar AXE e WCAG AA (labels, foco, contraste, ARIA).
- BEM nas classes SCSS (`template-list__header`).

## Ion Design System (`@brisanet/ion`)

Importe componentes standalone individualmente em `imports` (`IonButtonComponent`, `IonInputComponent`, `IonTableComponent`, `IonNoDataComponent`, ...). Padrões em uso:

- Lista: `<ion-table [config]="tableConfig()">` com `ConfigTable<T>` montado em `computed` (colunas `{ key, label, sort:false }`, `actions` com `call`, `danger`, `confirm`); vazio → `<ion-no-data>`; botão primário `<ion-button label iconType (ionOnClick)>`.
- Busca: `<ion-input [(value)]="signal">` com filtro `computed` no cliente (ou query ao server quando a rota suportar).
- Remoção: sempre com `confirm` (`type: 'negative'`).
- Feedback: `IonNotificationService`; modais: `IonModalService` (ver `shared/components/notify-modal`).
- Ícones e componentes disponíveis: consulte a doc do Ion antes de inventar nomes.

## Mídia e áudio (`features/contacts`)

- `data/audio-capture.ts`: `getUserMedia` + `MediaRecorder` (timeslice 1 s); prefere `audio/ogg;codecs=opus` (Firefox), senão `audio/webm;codecs=opus` (Chrome), senão não suportado (Safari). Mapeia `NotAllowedError`/`NotFoundError`/`NotReadableError` para permissão negada/sem microfone/ocupado; `stop()`/`cancel()` sempre chamam `track.stop()` (inclusive se cancelado durante o pedido de permissão).
- `data/webm-to-ogg.ts`: remux WebM → Ogg Opus sem recodificar (EBML mínimo, amostras pelo TOC, `granule = pre-skip + amostras`, CRC32 Ogg). O server só aceita Ogg Opus em `kind=AUDIO` e mede a duração como o `ms-agent`; qualquer mudança aqui deve manter a duração do server igual à gravada (±100 ms).
- `presentation/audio-recorder`: máquina de estados `IDLE → REQUESTING → RECORDING → PREVIEW → SENDING` com signals; mínimo de 1 s, teto de 5 min/5 MB (sem limite de 60 s, que é regra do `ms-agent`); o pai faz o POST e chama `markSent()`/`markSendFailed()` (falha mantém a pré-escuta). Botões só com ícone são `<button>` nativos com `aria-label` (o `ion-button` não aceita `aria-label` nem foco programático); estado anunciado em `aria-live`.
- `contact-detail`: anexo (`kind=FILE`, recusa > 5 MB no cliente), bolhas de áudio (player `/admin/media/<id>`, `preload="none"`, `error` → "Audio indisponivel") e de arquivo (HEAD único por tela → "Arquivo indisponivel"), "Reenviar entrega" em INBOUND com mídia. Microfone, anexo e reentrega ficam desabilitados com a conversa `REDIRECIONADA`.

## Utilitários e shared

`@shared/utils`: `formatDateTime`, `formatPhone` (use na exibição de datas/telefones; o server guarda telefone só com dígitos). `shared/**` e `core/**` são congelados; não colocar regra de negócio neles.

## Rotas de feature (modelo)

```ts
export const FOO_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./presentation/foo-list/foo-list.component').then((m) => m.FooListComponent) },
  { path: 'new', loadComponent: () => import('./presentation/foo-form/foo-form.component').then((m) => m.FooFormComponent) },
  { path: ':id/edit', loadComponent: () => import('./presentation/foo-form/foo-form.component').then((m) => m.FooFormComponent) },
];
```

Formulário que serve criação e edição lê `:id` de `ActivatedRoute.snapshot.paramMap` e decide `isEdit` (ver `template-form.component.ts`). Ordem das rotas: caminhos estáticos (`new`) antes de `:id`.

## Ambientes e proxy

`src/environments/environment*.ts` (`ng build --configuration`). Em dev, `proxy.json` encaminha `/admin/**` para `http://localhost:8080`; suba o server junto.

## Estilo e qualidade

Prettier (2 espaços, aspas simples, 100 colunas), ESLint (`angular-eslint`), TypeScript strict, sem `any` (use `unknown`). Texto de UI em português sem acentos, consistente com as telas existentes. Testes: RN1 não exige; se adicionar, use Vitest + Testing Library (`npm test`).

## Checklist antes de concluir

- [ ] Estrutura `domain/data/presentation` e rota lazy registrada.
- [ ] Nada em `core/` ou `shared/` alterado além de adições mínimas.
- [ ] OnPush + signals + control flow nativo; sem decorators de host/input/output.
- [ ] Erros HTTP não notificados em duplicidade.
- [ ] `cd web && npm run lint && npm run build`.
- [ ] Verificado na UI com server rodando, quando aplicável.
- [ ] Skills e `docs/routas.md` atualizados se algo mudou.
