import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButtonComponent, IonInputComponent, IonNotificationService } from '@brisanet/ion';
import { ContactService } from '../../data/contact.service';

@Component({
  selector: 'app-contact-form',
  imports: [IonButtonComponent, IonInputComponent],
  templateUrl: './contact-form.component.html',
  styleUrl: './contact-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactFormComponent implements OnInit {
  private readonly contactService = inject(ContactService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notification = inject(IonNotificationService);

  /** Id da rota `:id/edit`; ausente = criar. */
  protected readonly id = signal<string | undefined>(undefined);

  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly document = signal('');
  protected readonly email = signal('');
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);

  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly nameInvalid = computed(() => this.submitted() && !this.name().trim());
  protected readonly phoneInvalid = computed(() => this.submitted() && !/\d/.test(this.phone()));

  ngOnInit(): void {
    this.id.set(this.route.snapshot.paramMap.get('id') ?? undefined);
    const id = this.id();
    if (id !== undefined) {
      this.contactService.get(Number(id)).subscribe({
        next: (contact) => {
          this.name.set(contact.name);
          this.phone.set(contact.phone);
          this.document.set(contact.document);
          this.email.set(contact.email);
        },
        error: () => this.cancel(),
      });
    }
  }

  protected save(): void {
    this.submitted.set(true);
    if (this.nameInvalid() || this.phoneInvalid()) return;

    const payload = {
      name: this.name().trim(),
      phone: this.phone().trim(),
      document: this.document().trim(),
      email: this.email().trim(),
    };
    const id = this.id();
    const request$ =
      id !== undefined
        ? this.contactService.update(Number(id), payload)
        : this.contactService.create(payload);

    this.saving.set(true);
    request$.subscribe({
      next: (contact) => {
        this.saving.set(false);
        this.notification.success('Contato salvo', `"${contact.name}" foi salvo.`);
        this.router.navigate(['/contacts', contact.id]);
      },
      // O interceptor exibe a mensagem (ex.: 409 PHONE_CONFLICT); o formulario permanece preenchido.
      error: () => this.saving.set(false),
    });
  }

  protected cancel(): void {
    this.router.navigate(['/contacts']);
  }
}
