import { Routes } from '@angular/router';

export const TEMPLATES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./presentation/template-list/template-list.component').then(
        (m) => m.TemplateListComponent
      ),
  },
  {
    path: 'new',
    loadComponent: () =>
      import('./presentation/template-form/template-form.component').then(
        (m) => m.TemplateFormComponent
      ),
  },
  {
    path: ':id/edit',
    loadComponent: () =>
      import('./presentation/template-form/template-form.component').then(
        (m) => m.TemplateFormComponent
      ),
  },
];
