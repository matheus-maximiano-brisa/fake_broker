import { Component, inject, input } from '@angular/core';
import { IonIconComponent, IonButtonComponent, Highlight, IonModalService } from '@brisanet/ion';

@Component({
  selector: 'app-notify-modal',
  imports: [IonIconComponent, IonButtonComponent],
  templateUrl: './notify-modal.component.html',
  styleUrl: './notify-modal.component.scss',
})
export class NotifyModalComponent {
  private readonly modalService = inject(IonModalService);

  text = input<string>();
  confirmText = input<string>();

  highlight = Highlight.SIMPLE;

  confirm() {
    this.modalService.emitValueAndCloseModal({
      confirm: true,
    });
  }
  close() {
    this.modalService.closeModal();
  }
}
