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
import { TemplateService } from '../../data/template.service';
import { Template } from '../../domain/template.model';

@Component({
  selector: 'app-template-list',
  imports: [IonButtonComponent, IonInputComponent, IonTableComponent, IonNoDataComponent],
  templateUrl: './template-list.component.html',
  styleUrl: './template-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplateListComponent implements OnInit {
  private readonly templateService = inject(TemplateService);
  private readonly router = inject(Router);
  private readonly notification = inject(IonNotificationService);

  protected readonly templates = signal<Template[]>([]);
  protected readonly loading = signal(false);
  protected readonly search = signal('');

  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    return term
      ? this.templates().filter((template) => template.name.toLowerCase().includes(term))
      : this.templates();
  });

  protected readonly tableConfig = computed<ConfigTable<Template>>(() => ({
    data: this.filtered().map((template) => ({
      ...template,
      parametersLabel: template.parameters.join(', ') || '-',
    })),
    loading: this.loading(),
    columns: [
      { key: 'name', label: 'Nome', sort: false },
      { key: 'text', label: 'Texto', sort: false, hideLongData: true },
      { key: 'parametersLabel', label: 'Parametros', sort: false },
    ],
    actions: [
      {
        label: 'Editar',
        icon: 'pencil',
        call: (row) => this.edit(row.id),
      },
      {
        label: 'Remover',
        icon: 'trash',
        danger: true,
        call: (row) => this.remove(row),
        confirm: {
          title: 'Remover template?',
          dynamicDescription: (row) => `O template "${row.name}" sera removido.`,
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
    this.router.navigate(['/templates', 'new']);
  }

  private edit(id: number): void {
    this.router.navigate(['/templates', id, 'edit']);
  }

  private remove(template: Template): void {
    this.templateService.remove(template.id).subscribe({
      next: () => {
        this.notification.success('Template removido', `"${template.name}" foi removido.`);
        this.load();
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.templateService.list().subscribe({
      next: (templates) => {
        this.templates.set(templates);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
