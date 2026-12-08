import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  ConfigTable,
  IonButtonComponent,
  IonInputComponent,
  IonNoDataComponent,
  IonNotificationService,
  IonTableComponent,
} from '@brisanet/ion';
import { formatPhone } from '@shared/utils';
import { ContactService } from '../../data/contact.service';
import { Contact } from '../../domain/contact.model';

@Component({
  selector: 'app-contact-list',
  imports: [IonButtonComponent, IonInputComponent, IonTableComponent, IonNoDataComponent],
  templateUrl: './contact-list.component.html',
  styleUrl: './contact-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactListComponent implements OnInit {
  private readonly contactService = inject(ContactService);
  private readonly router = inject(Router);
  private readonly notification = inject(IonNotificationService);

  protected readonly contacts = signal<Contact[]>([]);
  protected readonly loading = signal(false);
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly id = signal('');

  protected readonly tableConfig = computed<ConfigTable<Contact>>(() => ({
    data: this.contacts().map((contact) => ({
      ...contact,
      phoneLabel: formatPhone(contact.phone),
    })),
    loading: this.loading(),
    columns: [
      { key: 'id', label: 'ID', sort: false },
      { key: 'name', label: 'Nome', sort: false },
      { key: 'phoneLabel', label: 'Telefone', sort: false },
      { key: 'email', label: 'E-mail', sort: false },
    ],
    actions: [
      { label: 'Abrir', icon: 'message-chat', call: (row) => this.open(row.id) },
      { label: 'Editar', icon: 'pencil', call: (row) => this.edit(row.id) },
      {
        label: 'Remover',
        icon: 'trash',
        danger: true,
        call: (row) => this.remove(row),
        confirm: {
          title: 'Remover contato?',
          dynamicDescription: (row) =>
            `O contato "${row.name}" e todo o seu historico serao removidos.`,
          type: 'negative',
          confirmText: 'Remover',
          cancelText: 'Cancelar',
        },
      },
    ],
  }));

  ngOnInit(): void {
    this.load();
  }

  protected create(): void {
    this.router.navigate(['/contacts', 'new']);
  }

  protected search(): void {
    this.load();
  }

  protected clear(): void {
    this.name.set('');
    this.phone.set('');
    this.id.set('');
    this.load();
  }

  private open(id: number): void {
    this.router.navigate(['/contacts', id]);
  }

  private edit(id: number): void {
    this.router.navigate(['/contacts', id, 'edit']);
  }

  private remove(contact: Contact): void {
    this.contactService.remove(contact.id).subscribe({
      next: () => {
        this.notification.success('Contato removido', `"${contact.name}" foi removido.`);
        this.load();
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.contactService
      .list({ name: this.name().trim(), phone: this.phone().trim(), id: this.id().trim() })
      .subscribe({
        next: (contacts) => {
          this.contacts.set(contacts);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }
}
