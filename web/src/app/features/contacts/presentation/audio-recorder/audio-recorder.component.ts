import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IonIconComponent } from '@brisanet/ion';
import {
  AudioCapture,
  AudioCaptureError,
  AudioCaptureErrorCode,
  audioCaptureSupport,
} from '../../data/audio-capture';
import { webmToOgg } from '../../data/webm-to-ogg';
import { formatDuration, MEDIA_MAX_BYTES } from '../../domain/contact.model';

export type RecorderState = 'IDLE' | 'REQUESTING' | 'RECORDING' | 'PREVIEW' | 'SENDING';

export interface RecordedAudio {
  /** sempre Ogg Opus */
  blob: Blob;
  durationMs: number;
}

const MIN_DURATION_MS = 1000;
/** Teto tecnico (nao e o limite de 60 s do ms-agent, que precisa ser testavel). */
const MAX_DURATION_MS = 5 * 60 * 1000;
/** Margem para o overhead do container Ogg apos o remux. */
const MAX_RECORDED_BYTES = Math.floor(MEDIA_MAX_BYTES * 0.95);
const TICK_MS = 250;

const CAPTURE_MESSAGES: Record<AudioCaptureErrorCode, string> = {
  UNSUPPORTED: 'Gravacao de audio nao suportada neste navegador. Use o Chrome ou o Firefox.',
  PERMISSION_DENIED:
    'Permissao do microfone negada. Libere o acesso no icone de cadeado da barra de endereco e tente novamente.',
  NO_MICROPHONE: 'Nenhum microfone encontrado. Conecte um microfone e tente novamente.',
  MICROPHONE_BUSY: 'O microfone esta em uso por outro aplicativo. Feche-o e tente novamente.',
  RECORDING_FAILED: 'Falha na gravacao do audio. Tente novamente.',
};

type FocusTarget = 'mic' | 'stop' | 'send';

/** Gravacao de nota de voz no estilo WhatsApp Web; o envio fica com o componente pai. */
@Component({
  selector: 'app-audio-recorder',
  imports: [IonIconComponent],
  templateUrl: './audio-recorder.component.html',
  styleUrl: './audio-recorder.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'audio-recorder' },
})
export class AudioRecorderComponent {
  private readonly injector = inject(Injector);

  readonly disabled = input(false);
  /** Audio pronto para envio; o pai chama `markSent()` ou `markSendFailed()` com o resultado. */
  readonly send = output<RecordedAudio>();

  private readonly micButton = viewChild<ElementRef<HTMLButtonElement>>('micButton');
  private readonly stopButton = viewChild<ElementRef<HTMLButtonElement>>('stopButton');
  private readonly sendButton = viewChild<ElementRef<HTMLButtonElement>>('sendButton');

  private readonly support = audioCaptureSupport();
  private capture?: AudioCapture;
  private timer?: ReturnType<typeof setInterval>;
  private startedAt = 0;
  private recorded?: RecordedAudio;

  protected readonly state = signal<RecorderState>('IDLE');
  protected readonly elapsedMs = signal(0);
  protected readonly previewUrl = signal<string | undefined>(undefined);
  /** parando a gravacao / convertendo para Ogg */
  protected readonly processing = signal(false);
  protected readonly errorMessage = signal<string | undefined>(undefined);
  protected readonly warningMessage = signal<string | undefined>(undefined);

  protected readonly supported = this.support.supported;
  protected readonly unsupportedMessage = CAPTURE_MESSAGES.UNSUPPORTED;
  protected readonly elapsedLabel = computed(() => formatDuration(this.elapsedMs()));
  protected readonly isPreview = computed(
    () => this.state() === 'PREVIEW' || this.state() === 'SENDING'
  );
  /** Anunciado em `aria-live` so na troca de estado, nao a cada segundo. */
  protected readonly statusText = computed(() => {
    switch (this.state()) {
      case 'REQUESTING':
        return 'Solicitando acesso ao microfone';
      case 'RECORDING':
        return this.processing() ? 'Finalizando a gravacao' : 'Gravando audio';
      case 'PREVIEW':
        return 'Gravacao concluida. Ouca, descarte ou envie.';
      case 'SENDING':
        return 'Enviando audio';
      default:
        return '';
    }
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.reset());
  }

  protected async startRecording(): Promise<void> {
    if (this.disabled() || this.state() !== 'IDLE') return;
    this.errorMessage.set(undefined);
    this.warningMessage.set(undefined);
    if (!this.support.supported) {
      this.errorMessage.set(CAPTURE_MESSAGES.UNSUPPORTED);
      return;
    }

    const capture = new AudioCapture(this.support, {
      onBytes: (bytes) => {
        if (bytes >= MAX_RECORDED_BYTES && this.state() === 'RECORDING') {
          void this.finishRecording('Limite de 5 MB atingido. A gravacao foi encerrada.');
        }
      },
      onError: (error) => this.fail(error),
    });
    this.capture = capture;
    this.state.set('REQUESTING');
    try {
      await capture.start();
    } catch (error) {
      // Cancelado (ex.: saiu da tela) enquanto pedia permissao.
      if (this.capture !== capture) return;
      this.fail(error);
      return;
    }
    if (this.capture !== capture) return;

    this.startedAt = performance.now();
    this.elapsedMs.set(0);
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.state.set('RECORDING');
    this.focus('stop');
  }

  protected cancelRecording(): void {
    this.reset();
    this.focus('mic');
  }

  protected stopRecording(): void {
    void this.finishRecording();
  }

  protected discard(): void {
    this.reset();
    this.focus('mic');
  }

  protected submit(): void {
    if (this.state() !== 'PREVIEW' || !this.recorded) return;
    this.errorMessage.set(undefined);
    this.state.set('SENDING');
    this.send.emit(this.recorded);
  }

  /** Envio concluido: volta ao estado inicial. */
  markSent(): void {
    this.reset();
    this.warningMessage.set(undefined);
  }

  /** Envio falhou: mantem a pre-escuta para nova tentativa. */
  markSendFailed(): void {
    if (this.state() !== 'SENDING') return;
    this.errorMessage.set('Falha ao enviar o audio. Tente novamente.');
    this.state.set('PREVIEW');
    this.focus('send');
  }

  private tick(): void {
    const elapsed = performance.now() - this.startedAt;
    this.elapsedMs.set(elapsed);
    if (elapsed >= MAX_DURATION_MS && this.state() === 'RECORDING') {
      void this.finishRecording('Limite de 5 minutos atingido. A gravacao foi encerrada.');
    }
  }

  private async finishRecording(limitWarning?: string): Promise<void> {
    const capture = this.capture;
    if (!capture || this.state() !== 'RECORDING' || this.processing()) return;
    this.stopTimer();
    const durationMs = Math.round(performance.now() - this.startedAt);
    this.elapsedMs.set(durationMs);
    // Evita segundo "parar" durante o fim assincrono (stop + remux).
    this.processing.set(true);

    let blob: Blob;
    try {
      blob = await capture.stop();
    } catch {
      this.fail(new AudioCaptureError('RECORDING_FAILED'));
      return;
    }
    if (this.capture !== capture) return;
    this.capture = undefined;

    if (blob.size === 0 || durationMs < MIN_DURATION_MS) {
      this.reset();
      this.warningMessage.set('Gravacao muito curta (minimo de 1 segundo). Nada foi enviado.');
      this.focus('mic');
      return;
    }

    let ogg: Blob;
    try {
      ogg = this.support.needsRemux ? await webmToOgg(blob) : blob;
    } catch {
      this.reset();
      this.errorMessage.set('Falha ao converter o audio. Tente gravar novamente.');
      this.focus('mic');
      return;
    }

    this.recorded = { blob: new Blob([ogg], { type: 'audio/ogg' }), durationMs };
    this.previewUrl.set(URL.createObjectURL(this.recorded.blob));
    this.warningMessage.set(limitWarning);
    this.processing.set(false);
    this.state.set('PREVIEW');
    this.focus('send');
  }

  private fail(error: unknown): void {
    const code = error instanceof AudioCaptureError ? error.code : 'RECORDING_FAILED';
    this.reset();
    this.errorMessage.set(CAPTURE_MESSAGES[code]);
    this.focus('mic');
  }

  /** Libera microfone, timer e URL de pre-escuta; volta a IDLE. */
  private reset(): void {
    this.stopTimer();
    this.capture?.cancel();
    this.capture = undefined;
    this.recorded = undefined;
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewUrl.set(undefined);
    this.elapsedMs.set(0);
    this.processing.set(false);
    this.state.set('IDLE');
  }

  private stopTimer(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }

  private focus(target: FocusTarget): void {
    afterNextRender(
      () => {
        const ref =
          target === 'mic'
            ? this.micButton()
            : target === 'stop'
              ? this.stopButton()
              : this.sendButton();
        ref?.nativeElement.focus();
      },
      { injector: this.injector }
    );
  }
}
