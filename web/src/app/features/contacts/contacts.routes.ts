import { Routes } from '@angular/router';

export const CONTACTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./presentation/contact-list/contact-list.component').then(
        (m) => m.ContactListComponent
      ),
  },
  {
    path: 'new',
    loadComponent: () =>
      import('./presentation/contact-form/contact-form.component').then(
        (m) => m.ContactFormComponent
      ),
  },
  {
    path: ':id/edit',
    loadComponent: () =>
      import('./presentation/contact-form/contact-form.component').then(
        (m) => m.ContactFormComponent
      ),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./presentation/contact-detail/contact-detail.component').then(
        (m) => m.ContactDetailComponent
      ),
  },
];
