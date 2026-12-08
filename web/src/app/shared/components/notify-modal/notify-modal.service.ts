import { inject, Injectable } from '@angular/core';
import { IonModalService } from '@brisanet/ion';
import { NotifyModalComponent } from './notify-modal.component';

interface NotifyModalProps {
  text: string;
  confirmText?: string;
  confirm?: () => void;
}
@Injectable({
  providedIn: 'root',
})
export class NotifyModalService {
  modalService = inject(IonModalService);

  open({ text, confirmText, confirm }: NotifyModalProps) {
    this.modalService
      .open(NotifyModalComponent, {
        id: 'app-notify-modal-id',
        width: 374,
        footer: {
          hide: true,
        },
        ionParams: {
          text,
          confirmText,
        },
        overlayCanDismiss: false,
      })
      .subscribe(() => {
        confirm?.();
      });
  }
}
