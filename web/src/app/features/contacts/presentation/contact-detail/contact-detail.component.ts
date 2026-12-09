import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButtonComponent, IonIconComponent, IonNotificationService } from '@brisanet/ion';
import { formatDateTime, formatPhone } from '@shared/utils';
import { ContactService } from '../../data/contact.service';
import {
  ContactDetail,
  ContactMessage,
  formatBytes,
  formatDuration,
  MEDIA_MAX_BYTES,
  mediaUrl,
  Protocol,
  ReplyResult,
  WebhookResult,
} from '../../domain/contact.model';
import { AudioRecorderComponent, RecordedAudio } from '../audio-recorder/audio-recorder.component';

@Component({
  selector: 'app-contact-detail',
  imports: [IonButtonComponent, IonIconComponent, AudioRecorderComponent],
  templateUrl: './contact-detail.component.html',
  styleUrl: './contact-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactDetailComponent implements OnInit {
  private readonly contactService = inject(ContactService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notification = inject(IonNotificationService);

  private readonly recorder = viewChild(AudioRecorderComponent);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  private contactId = 0;

  protected readonly contact = signal<ContactDetail | undefined>(undefined);
  protected readonly messages = signal<ContactMessage[]>([]);
  protected readonly loading = signal(false);
  protected readonly sending = signal(false);
  protected readonly clearing = signal(false);
  protected readonly reply = signal('');
  protected readonly webhookResult = signal<WebhookResult | undefined>(undefined);
  protected readonly sendingFile = signal(false);
  /** mensagem cuja entrega esta sendo reenviada */
  protected readonly redeliveringId = signal<number | undefined>(undefined);
  /** midias cujo arquivo nao existe mais (player/HEAD com erro) */
  protected readonly unavailableMedia = signal<ReadonlySet<string>>(new Set());
  /** anexos ja conferidos nesta tela (evita um HEAD por anexo a cada refresh) */
  private readonly checkedFiles = new Set<string>();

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
  protected readonly formatDuration = formatDuration;
  protected readonly formatBytes = formatBytes;
  protected readonly mediaUrl = mediaUrl;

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

  /** Audio gravado (Ogg Opus) enviado como contato com `kind=AUDIO`. */
  protected sendAudio(audio: RecordedAudio): void {
    this.contactService.sendMedia(this.contactId, audio.blob, 'AUDIO').subscribe({
      next: (result) => {
        this.recorder()?.markSent();
        this.afterMediaSent(result);
      },
      error: () => {
        this.recorder()?.markSendFailed();
        this.refresh();
      },
    });
  }

  protected openFilePicker(): void {
    this.fileInput()?.nativeElement.click();
  }

  /** Arquivo qualquer (JPEG, MP4...) enviado como contato com `kind=FILE`. */
  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MEDIA_MAX_BYTES) {
      this.notification.warning('Arquivo muito grande', 'O limite de envio e de 5 MB.');
      return;
    }
    if (file.size === 0) {
      this.notification.warning('Arquivo vazio', 'Escolha um arquivo com conteudo.');
      return;
    }
    this.sendingFile.set(true);
    this.contactService.sendMedia(this.contactId, file, 'FILE').subscribe({
      next: (result) => {
        this.sendingFile.set(false);
        this.afterMediaSent(result);
      },
      error: () => {
        this.sendingFile.set(false);
        this.refresh();
      },
    });
  }

  /** Reenvia o webhook da mesma midia; o historico nao muda. */
  protected redeliver(message: ContactMessage): void {
    if (this.redeliveringId() !== undefined) return;
    this.redeliveringId.set(message.id);
    this.contactService.redeliver(message.id).subscribe({
      next: (webhook) => {
        this.redeliveringId.set(undefined);
        this.webhookResult.set(webhook);
      },
      error: () => this.redeliveringId.set(undefined),
    });
  }

  protected markMediaUnavailable(mediaId: string): void {
    this.unavailableMedia.update((current) => new Set(current).add(mediaId));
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

  private afterMediaSent({ webhook }: ReplyResult): void {
    this.webhookResult.set(webhook);
    this.refresh();
  }

  /** Arquivos (nao audio) nao tem player: confere uma vez por tela se ainda existem em disco. */
  private checkFilesAvailability(messages: ContactMessage[]): void {
    for (const message of messages) {
      const media = message.media;
      if (!media || media.kind !== 'FILE' || this.checkedFiles.has(media.id)) continue;
      this.checkedFiles.add(media.id);
      this.contactService.mediaExists(media.id).subscribe((exists) => {
        if (!exists) this.markMediaUnavailable(media.id);
      });
    }
  }

  private loadMessages(): void {
    this.contactService.messages(this.contactId).subscribe({
      next: (messages) => {
        this.messages.set(messages);
        this.loading.set(false);
        this.checkFilesAvailability(messages);
      },
      error: () => this.loading.set(false),
    });
  }
}
