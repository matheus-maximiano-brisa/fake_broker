import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButtonComponent, IonInputComponent, IonNotificationService } from '@brisanet/ion';
import { TemplateService } from '../../data/template.service';
import { extractParameters } from '../../domain/template.model';

@Component({
  selector: 'app-template-form',
  imports: [FormsModule, IonButtonComponent, IonInputComponent],
  templateUrl: './template-form.component.html',
  styleUrl: './template-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplateFormComponent implements OnInit {
  private readonly templateService = inject(TemplateService);
  private readonly router = inject(Router);
  private readonly notification = inject(IonNotificationService);

  private readonly route = inject(ActivatedRoute);

  /** Id da rota `:id/edit`; ausente = criar. */
  protected readonly id = signal<string | undefined>(undefined);

  protected readonly name = signal('');
  protected readonly text = signal('');
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);

  protected readonly parameters = computed(() => extractParameters(this.text()));
  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly nameInvalid = computed(() => this.submitted() && !this.name().trim());
  protected readonly textInvalid = computed(() => this.submitted() && !this.text().trim());

  ngOnInit(): void {
    this.id.set(this.route.snapshot.paramMap.get('id') ?? undefined);
    const id = this.id();
    if (id !== undefined) {
      this.templateService.get(Number(id)).subscribe({
        next: (template) => {
          this.name.set(template.name);
          this.text.set(template.text);
        },
        error: () => this.back(),
      });
    }
  }

  protected onText(event: Event): void {
    this.text.set((event.target as HTMLTextAreaElement).value);
  }

  protected save(): void {
    this.submitted.set(true);
    if (!this.name().trim() || !this.text().trim()) return;

    const payload = { name: this.name().trim(), text: this.text() };
    const id = this.id();
    const request$ =
      id !== undefined
        ? this.templateService.update(Number(id), payload)
        : this.templateService.create(payload);

    this.saving.set(true);
    request$.subscribe({
      next: (template) => {
        this.saving.set(false);
        this.notification.success('Template salvo', `"${template.name}" foi salvo.`);
        this.back();
      },
      // O interceptor exibe a mensagem (ex.: 409); o formulario permanece preenchido.
      error: () => this.saving.set(false),
    });
  }

  protected back(): void {
    this.router.navigate(['/templates']);
  }
}
