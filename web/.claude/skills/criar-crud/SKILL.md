---
name: criar-crud
description: Gera scaffolding completo de uma nova feature CRUD Angular no projeto Web (boilerplate) seguindo Clean Architecture simplificada. Use quando o usuário pedir para criar uma nova feature, módulo, entidade, tela de listagem ou CRUD. Também use quando o usuário mencionar "gerar feature", "criar módulo", "novo CRUD", "nova tela de listagem" ou descrever uma entidade de negócio que precisa de tela.
---

# Criar Feature CRUD — Web Boilerplate

Gera o scaffolding completo de uma nova feature seguindo a Clean Architecture do projeto.
A estrutura é **simplificada**: o repositório trabalha diretamente com a entidade.

---

## Passo 1 — Coletar informações

Se o usuário não informou, pergunte:

1. **Nome da feature** em kebab-case (ex.: `purchase-order`, `product-category`)
2. **Campos da entidade** — nome e tipo TypeScript de cada campo além de `id: number`
   - Ex.: `nome: string`, `valor: number`, `dataValidade: string`
3. **Caminho da API** (ex.: `/planos`, `/categorias`) — se não informado, use `/<feature-name-plural>`
4. **Título legível** para o menu/breadcrumb (ex.: `Planos`, `Categorias de produto`)

Se o usuário já forneceu essas informações na solicitação, use-as diretamente sem perguntar de novo.

---

## Passo 2 — Nomenclatura

Derive os nomes a partir do kebab-case informado:

| Variante               | Exemplo (`purchase-order`) |
| ---------------------- | -------------------------- |
| kebab-case             | `purchase-order`           |
| PascalCase             | `PurchaseOrder`            |
| SCREAMING_SNAKE        | `PURCHASE_ORDER`           |
| Plural da rota (kebab) | `purchase-orders`          |

---

## Passo 3 — Criar os arquivos

Crie todos os arquivos abaixo. Adapte os templates com os nomes e campos reais.

### 3.1 Entity — `domain/<feature-name>.entity.ts`

```typescript
export interface <PascalCase> {
  id: number;
  // campos informados pelo usuário
}
```

### 3.2 Filter — `infrastructure/filters/<feature-name>.filter.ts`

Inclua apenas os campos que fazem sentido como filtro de busca.

```typescript
export interface <PascalCase>Filter {
  // campo?: tipo;
}
```

### 3.3 Repository — `infrastructure/repositories/<feature-name>.repository.ts`

Usa `BaseHttpRepository` de `@app/shared/infrastructure/repositories/base-http.repository`.
Trabalha diretamente com a entidade — sem DTO intermediário.

```typescript
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import {
  BaseHttpRepository,
  ResponseData,
} from '@app/shared/infrastructure/repositories/base-http.repository';
import { PayloadFilter } from '@app/shared/infrastructure/pagination.interface';
import { <PascalCase> } from '../../domain/<feature-name>.entity';
import { <PascalCase>Filter } from '../filters/<feature-name>.filter';

@Injectable({ providedIn: 'root' })
export class <PascalCase>Repository extends BaseHttpRepository {
  private readonly url = `${environment.baseUrl}/<api-path>`;

  list(payload: PayloadFilter<<PascalCase>Filter>): Observable<ResponseData<<PascalCase>[]>> {
    return this._get<<PascalCase>[]>(this.url, payload);
  }

  create(item: Partial<<PascalCase>>): Observable<<PascalCase>> {
    return this._post<<PascalCase>>(this.url, item);
  }

  update(id: number, item: Partial<<PascalCase>>): Observable<<PascalCase>> {
    return this._put<<PascalCase>>(`${this.url}/${id}`, item);
  }

  remove(id: number): Observable<void> {
    return this._delete<void>(`${this.url}/${id}`);
  }
}
```

### 3.4 Service — `application/services/<feature-name>.service.ts`

Implementa `BnCrudService<<PascalCase>>` de `@app/shared/components/bn-crud/bn-crud.types`.
Repassa chamadas direto ao repositório.

```typescript
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { <PascalCase> } from '../../domain/<feature-name>.entity';
import { <PascalCase>Repository } from '../../infrastructure/repositories/<feature-name>.repository';
import { PayloadFilter } from '@app/shared/infrastructure/pagination.interface';
import { ResponseData } from '@app/shared/infrastructure/repositories/base-http.repository';
import { BnCrudService } from '@app/shared/components/bn-crud/bn-crud.types';

@Injectable({ providedIn: 'root' })
export class <PascalCase>Service implements BnCrudService<<PascalCase>> {
  private repository = inject(<PascalCase>Repository);

  list(filter?: PayloadFilter<unknown>): Observable<ResponseData<<PascalCase>[]>> {
    return this.repository.list(filter as any);
  }

  create(data: unknown): Observable<<PascalCase>> {
    return this.repository.create(data as Partial<<PascalCase>>);
  }

  update(id: unknown, data: Partial<<PascalCase>>): Observable<<PascalCase>> {
    return this.repository.update(id as number, data);
  }

  delete(id: unknown): Observable<void> {
    return this.repository.remove(id as number);
  }
}
```

### 3.5 Page Component — `presentation/pages/<feature-name>-list/<feature-name>-list.component.ts`

Usa `BnCrudComponent` de `@app/shared/components/bn-crud/bn-crud.component`.

Para os campos de filtro e formulário (create/edit), use os tipos disponíveis no `@brisanet/ion`:

- Textos: `'text'`
- Números: `'number'`
- Datas: `'datepicker'`
- Seleção: `'select'` (requer `options`)

Para colunas da tabela, use `key` com o nome exato do campo na entidade.

```typescript
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BnCrudComponent } from '@app/shared/components/bn-crud/bn-crud.component';
import { BnCrudConfig } from '@app/shared/components/bn-crud/bn-crud.types';
import { <PascalCase>Service } from '../../../application/services/<feature-name>.service';

@Component({
  selector: 'app-<feature-name>-list',
  standalone: true,
  imports: [BnCrudComponent],
  template: `<bn-crud [service]="service" [config]="config" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class <PascalCase>ListComponent {
  service = inject(<PascalCase>Service);

  config: BnCrudConfig = {
    header: {
      title: '<Título legível>',
      breadcrumbs: [{ label: '<Título legível>', link: '/<kebab-plural>' }],
    },
    filter: {
      title: 'Filtrar <título-lower>',
      fields: [
        // campos string que fazem sentido como filtro
        // { label: 'Nome', key: 'nome', type: 'text', placeholder: 'Buscar por nome' },
      ],
    },
    table: {
      title: 'Lista de <título-lower-plural>',
      createButtonLabel: 'Novo(a) <título-singular>',
      columns: [
        // { key: 'campo', label: 'Label da coluna', sort: false },
      ],
    },
    create: {
      modalWidth: 600,
      wizardConfig: {
        title: 'Novo(a) <título-singular>',
        steps: [
          {
            title: 'Dados',
            fields: [
              // campos do formulário de criação
            ],
          },
        ],
      },
    },
    edit: {
      title: 'Editar <título-singular>',
      fields: [
        // mesmos campos do create
      ],
    },
  };
}
```

### 3.6 Routes — `presentation/routes.ts`

```typescript
import { Routes } from '@angular/router';

export const <SCREAMING_SNAKE>_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/<feature-name>-list/<feature-name>-list.component').then(
        (m) => m.<PascalCase>ListComponent
      ),
  },
];
```

---

## Passo 4 — Registrar rota em `app.routes.ts`

Adicione dentro do array `children` do route raiz (protegido pelo `AuthGuard`), junto aos outros itens de menu:

```typescript
{
  path: '<kebab-plural>',
  data: {
    title: '<Título legível>',
    icon: 'box',          // ícone do @brisanet/ion
    subtitle: '<Descrição curta da funcionalidade>',
  },
  loadChildren: () =>
    import('./features/<feature-name>/presentation/routes').then(
      (m) => m.<SCREAMING_SNAKE>_ROUTES
    ),
},
```

> O `MenuService` é dinâmico — qualquer rota com `data.title` aparece automaticamente no menu lateral. Não é necessário editar mais nenhum arquivo.

---

## Estrutura final gerada

```
src/app/features/<feature-name>/
├── domain/
│   └── <feature-name>.entity.ts
├── infrastructure/
│   ├── filters/
│   │   └── <feature-name>.filter.ts
│   └── repositories/
│       └── <feature-name>.repository.ts
├── application/
│   └── services/
│       └── <feature-name>.service.ts
└── presentation/
    ├── pages/
    │   └── <feature-name>-list/
    │       └── <feature-name>-list.component.ts
    └── routes.ts
```

---

## Notas importantes

- **Sem DTOs e sem mappers**: o repositório trabalha direto com a entidade. Se no futuro a API retornar snake_case diferente do camelCase da entidade, adicione `infrastructure/dtos/` e `application/mappers/` seguindo o padrão `PlanDto` / `PlanMapper` como referência em `features/plans/`.
- **Path aliases**: use sempre `@app/` para `src/app/` e `@env/` para `src/environments/` (configurado em `tsconfig.json`).
- **Standalone components**: todos os componentes são `standalone: true`. Não crie NgModules.
- **Change detection**: sempre use `ChangeDetectionStrategy.OnPush`.
