import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, AbstractControl } from '@angular/forms';
import { IonNotificationService } from '@brisanet/ion';
import { SettingsService } from '../data/settings.service';
import { isValidWebhookUrl } from '../domain/webhook-settings.model';

@Component({
  selector: 'app-webhook-settings',
  imports: [ReactiveFormsModule],
  templateUrl: './webhook-settings.component.html',
  styleUrl: './webhook-settings.component.scss',
})
export class WebhookSettingsComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(SettingsService);
  private notification = inject(IonNotificationService);

  loading = signal(true);
  saving = signal(false);

  form = this.fb.nonNullable.group({
    url: ['', [(c: AbstractControl) => (isValidWebhookUrl(c.value ?? '') ? null : { url: true })]],
    secret: [''],
  });

  ngOnInit(): void {
    this.service.getWebhook().subscribe({
      next: (settings) => {
        this.form.setValue({ url: settings.url, secret: settings.secret });
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.service.saveWebhook(this.form.getRawValue()).subscribe({
      next: (settings) => {
        this.form.setValue({ url: settings.url, secret: settings.secret });
        this.notification.success('Configuracao salva', 'O proximo envio usara a nova URL.');
        this.saving.set(false);
      },
      error: () => this.saving.set(false),
    });
  }
}
