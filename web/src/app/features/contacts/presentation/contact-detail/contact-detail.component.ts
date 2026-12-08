import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButtonComponent, IonNotificationService } from '@brisanet/ion';
import { formatDateTime, formatPhone } from '@shared/utils';
import { ContactService } from '../../data/contact.service';
import { ContactDetail, ContactMessage, Protocol, WebhookResult } from '../../domain/contact.model';

@Component({
  selector: 'app-contact-detail',
  imports: [IonButtonComponent],
  templateUrl: './contact-detail.component.html',
  styleUrl: './contact-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactDetailComponent implements OnInit {
  private readonly contactService = inject(ContactService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notification = inject(IonNotificationService);

  private contactId = 0;

  protected readonly contact = signal<ContactDetail | undefined>(undefined);
  protected readonly messages = signal<ContactMessage[]>([]);
  protected readonly loading = signal(false);
  protected readonly sending = signal(false);
  protected readonly clearing = signal(false);
  protected readonly reply = signal('');
  protected readonly webhookResult = signal<WebhookResult | undefined>(undefined);

  protected readonly redirected = computed(
    () => this.contact()?.conversationStatus === 'REDIRECIONADA'
  );
  protected readonly canSend = computed(
    () => !this.redirected() && !this.sending() && this.reply().trim().length > 0
  );
  protected readonly phoneLabel = computed(() => formatPhone(this.contact()?.phone));
  protected readonly webhookFailed = computed(() => {
    const result = this.webhookResult();
    return !!result && !result.delivered && result.skipped !== 'NO_URL';
  });

  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.contactId = Number(this.route.snapshot.paramMap.get('id'));
    this.refresh();
  }

  protected refresh(): void {
    this.loading.set(true);
    this.contactService.get(this.contactId).subscribe({
      next: (contact) => {
        this.contact.set(contact);
        this.loadMessages();
      },
      error: () => {
        this.loading.set(false);
        this.router.navigate(['/contacts']);
      },
    });
  }

  protected onReplyInput(event: Event): void {
    this.reply.set((event.target as HTMLTextAreaElement).value);
  }

  protected send(): void {
    if (!this.canSend()) return;
    this.sending.set(true);
    this.contactService.reply(this.contactId, this.reply().trim()).subscribe({
      next: ({ webhook }) => {
        this.sending.set(false);
        this.reply.set('');
        this.webhookResult.set(webhook);
        this.refresh();
      },
      error: () => {
        this.sending.set(false);
        // 409: conversa foi redirecionada em paralelo; recarrega para refletir o bloqueio.
        this.refresh();
      },
    });
  }

  protected closeProtocol(protocol: Protocol): void {
    this.contactService.closeProtocol(protocol.id).subscribe({
      next: () => {
        this.notification.success('Protocolo encerrado', `Protocolo #${protocol.id} encerrado.`);
        this.refresh();
      },
    });
  }

  protected clearRedirect(): void {
    this.clearing.set(true);
    this.contactService.clearRedirect(this.contactId).subscribe({
      next: () => {
        this.clearing.set(false);
        this.webhookResult.set(undefined);
        this.notification.success('Redirecionamento removido', 'Conversa encerrada e ativa.');
        this.refresh();
      },
      error: () => this.clearing.set(false),
    });
  }

  protected edit(): void {
    this.router.navigate(['/contacts', this.contactId, 'edit']);
  }

  protected back(): void {
    this.router.navigate(['/contacts']);
  }

  private loadMessages(): void {
    this.contactService.messages(this.contactId).subscribe({
      next: (messages) => {
        this.messages.set(messages);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
