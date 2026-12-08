import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./core/layouts/main-layout/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'contacts' },
      {
        path: 'contacts',
        data: { title: 'Contatos', icon: 'message-chat', subtitle: 'Conversas e contatos' },
        loadChildren: () =>
          import('./features/contacts/contacts.routes').then((m) => m.CONTACTS_ROUTES),
      },
      {
        path: 'templates',
        data: { title: 'Templates', icon: 'doc-empty', subtitle: 'Templates de mensagem' },
        loadChildren: () =>
          import('./features/templates/templates.routes').then((m) => m.TEMPLATES_ROUTES),
      },
      {
        path: 'settings',
        data: { title: 'Configuracoes', icon: 'link', subtitle: 'Webhook e ajustes' },
        loadChildren: () =>
          import('./features/settings/settings.routes').then((m) => m.SETTINGS_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: '/contacts', pathMatch: 'full' },
];
