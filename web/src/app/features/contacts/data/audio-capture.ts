/** Formatos aceitos do MediaRecorder, em ordem de preferencia (Ogg dispensa conversao). */
const OGG_OPUS = 'audio/ogg;codecs=opus';
const WEBM_OPUS = 'audio/webm;codecs=opus';

/** Intervalo de entrega dos pedacos: permite contar os bytes para o teto de 5 MB. */
const TIMESLICE_MS = 1000;

export type AudioCaptureErrorCode =
  | 'UNSUPPORTED'
  | 'PERMISSION_DENIED'
  | 'NO_MICROPHONE'
  | 'MICROPHONE_BUSY'
  | 'RECORDING_FAILED';

export class AudioCaptureError extends Error {
  constructor(
    readonly code: AudioCaptureErrorCode,
    message?: string
  ) {
    super(message ?? code);
    this.name = 'AudioCaptureError';
  }
}

export interface AudioCaptureSupport {
  supported: boolean;
  /** mime usado no MediaRecorder */
  mimeType?: string;
  /** true quando o navegador grava WebM e e preciso remuxar para Ogg */
  needsRemux: boolean;
}

/** Detecta suporte a gravacao Opus (Firefox: Ogg; Chrome: WebM; Safari: sem suporte). */
export function audioCaptureSupport(): AudioCaptureSupport {
  const hasApis =
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia;
  if (!hasApis) return { supported: false, needsRemux: false };
  if (MediaRecorder.isTypeSupported(OGG_OPUS)) {
    return { supported: true, mimeType: OGG_OPUS, needsRemux: false };
  }
  if (MediaRecorder.isTypeSupported(WEBM_OPUS)) {
    return { supported: true, mimeType: WEBM_OPUS, needsRemux: true };
  }
  return { supported: false, needsRemux: false };
}

function mapGetUserMediaError(error: unknown): AudioCaptureError {
  const name = error instanceof DOMException || error instanceof Error ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return new AudioCaptureError('PERMISSION_DENIED');
    case 'NotFoundError':
    case 'OverconstrainedError':
      return new AudioCaptureError('NO_MICROPHONE');
    case 'NotReadableError':
    case 'AbortError':
      return new AudioCaptureError('MICROPHONE_BUSY');
    default:
      return new AudioCaptureError('RECORDING_FAILED');
  }
}

export interface AudioCaptureCallbacks {
  /** total de bytes gravados ate agora */
  onBytes?: (totalBytes: number) => void;
  /** falha do MediaRecorder ou do microfone (ex.: desconectado) durante a gravacao */
  onError?: (error: AudioCaptureError) => void;
}

/**
 * Captura de audio do microfone com MediaRecorder. Uma instancia por gravacao.
 * `stop()` e `cancel()` sempre liberam o microfone (`track.stop()`).
 */
export class AudioCapture {
  private stream?: MediaStream;
  private recorder?: MediaRecorder;
  private chunks: Blob[] = [];
  private bytes = 0;
  private released = false;

  constructor(
    private readonly support: AudioCaptureSupport,
    private readonly callbacks: AudioCaptureCallbacks = {}
  ) {}

  get mimeType(): string {
    return this.support.mimeType ?? '';
  }

  async start(): Promise<void> {
    if (!this.support.supported || !this.support.mimeType) {
      throw new AudioCaptureError('UNSUPPORTED');
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
    } catch (error) {
      throw mapGetUserMediaError(error);
    }
    // Cancelado enquanto o navegador pedia permissao.
    if (this.released) {
      this.stopTracks();
      throw new AudioCaptureError('RECORDING_FAILED', 'Gravacao cancelada');
    }

    try {
      this.recorder = new MediaRecorder(this.stream, { mimeType: this.support.mimeType });
    } catch {
      this.release();
      throw new AudioCaptureError('RECORDING_FAILED');
    }
    this.recorder.addEventListener('dataavailable', (event: BlobEvent) => {
      if (event.data.size === 0) return;
      this.chunks.push(event.data);
      this.bytes += event.data.size;
      this.callbacks.onBytes?.(this.bytes);
    });
    this.recorder.addEventListener('error', () => {
      this.release();
      this.callbacks.onError?.(new AudioCaptureError('RECORDING_FAILED'));
    });
    // Microfone desconectado durante a gravacao.
    for (const track of this.stream.getAudioTracks()) {
      track.addEventListener('ended', () => {
        if (this.released) return;
        this.release();
        this.callbacks.onError?.(new AudioCaptureError('RECORDING_FAILED'));
      });
    }
    this.recorder.start(TIMESLICE_MS);
  }

  /** Para a gravacao e devolve o audio no formato do MediaRecorder. */
  stop(): Promise<Blob> {
    const recorder = this.recorder;
    if (!recorder || recorder.state === 'inactive') {
      this.release();
      return Promise.resolve(new Blob(this.chunks, { type: this.mimeType }));
    }
    return new Promise<Blob>((resolve) => {
      recorder.addEventListener(
        'stop',
        () => {
          this.stopTracks();
          this.released = true;
          resolve(new Blob(this.chunks, { type: this.mimeType }));
        },
        { once: true }
      );
      recorder.stop();
    });
  }

  /** Descarta a gravacao e libera o microfone. Idempotente. */
  cancel(): void {
    this.chunks = [];
    this.release();
  }

  private release(): void {
    this.released = true;
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // recorder ja encerrado
      }
    }
    this.stopTracks();
  }

  private stopTracks(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
  }
}
