import { AppError } from './errors';

// Opus sempre usa clock de 48 kHz para o granule position.
const OPUS_SAMPLE_RATE = 48000;
const OGG_HEADER_SIZE = 27;

function invalidAudio(message: string): AppError {
  return new AppError('INVALID_AUDIO', 400, message);
}

/** True se os bytes comecam com uma pagina Ogg (`OggS`). */
export function isOgg(bytes: Buffer): boolean {
  return bytes.length >= 4 && bytes.toString('latin1', 0, 4) === 'OggS';
}

/**
 * Valida Ogg Opus pelos bytes e calcula a duracao pelo mesmo metodo do ms-agent:
 * `(granule da ultima pagina integra - pre-skip) / 48000`. Paginas truncadas no fim sao ignoradas.
 * Lanca `400 INVALID_AUDIO` se nao for Ogg Opus ou se a duracao for <= 0.
 */
export function parseOggOpus(bytes: Buffer): { durationMs: number } {
  if (!isOgg(bytes)) throw invalidAudio('Audio deve ser Ogg Opus');

  let offset = 0;
  let serial: number | undefined;
  let preSkip: number | undefined;
  let lastGranule: bigint | undefined;

  while (offset + OGG_HEADER_SIZE <= bytes.length) {
    if (bytes.toString('latin1', offset, offset + 4) !== 'OggS') break;
    const segmentCount = bytes.readUInt8(offset + 26);
    const tableEnd = offset + OGG_HEADER_SIZE + segmentCount;
    if (tableEnd > bytes.length) break;
    let bodySize = 0;
    for (let i = offset + OGG_HEADER_SIZE; i < tableEnd; i++) bodySize += bytes[i];
    const pageEnd = tableEnd + bodySize;
    if (pageEnd > bytes.length) break; // pagina truncada

    const granule = bytes.readBigInt64LE(offset + 6);
    const pageSerial = bytes.readUInt32LE(offset + 14);

    if (serial === undefined) {
      // Primeira pagina: o primeiro pacote precisa ser o OpusHead (pre-skip: uint16 LE no offset 10).
      if (bodySize < 19 || bytes.toString('latin1', tableEnd, tableEnd + 8) !== 'OpusHead') {
        throw invalidAudio('Audio deve ser Ogg Opus');
      }
      serial = pageSerial;
      preSkip = bytes.readUInt16LE(tableEnd + 10);
    } else if (pageSerial === serial && granule >= 0n) {
      // granule -1 = pagina sem pacote finalizado; nao altera a posicao.
      lastGranule = granule;
    }

    offset = pageEnd;
  }

  if (serial === undefined || preSkip === undefined) {
    throw invalidAudio('Audio deve ser Ogg Opus');
  }
  const samples = (lastGranule ?? 0n) - BigInt(preSkip);
  if (samples <= 0n) throw invalidAudio('Audio sem amostras');

  return { durationMs: Math.round((Number(samples) * 1000) / OPUS_SAMPLE_RATE) };
}

export type DetectedFileType = 'OGG' | 'JPEG' | 'MP4' | 'WEBP' | 'UNKNOWN';

/** Detecta o tipo pelos primeiros bytes (magic number), ignorando o content-type informado. */
export function detectFileType(bytes: Buffer): DetectedFileType {
  if (isOgg(bytes)) return 'OGG';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG';
  }
  if (bytes.length >= 8 && bytes.toString('latin1', 4, 8) === 'ftyp') return 'MP4';
  if (
    bytes.length >= 12 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP'
  ) {
    return 'WEBP';
  }
  return 'UNKNOWN';
}

interface FileTypeInfo {
  /** content-type real (rota admin / UI) */
  mimeType: string;
  /** content-type que o storage da Robbu devolve (rota publica /v2/file) */
  robbuContentType: string;
  extension: string;
}

const FILE_TYPES: Record<DetectedFileType, FileTypeInfo> = {
  OGG: { mimeType: 'audio/ogg', robbuContentType: 'audio/ogg', extension: 'ogg' },
  JPEG: { mimeType: 'image/jpeg', robbuContentType: 'image/jpeg', extension: 'jpg' },
  MP4: { mimeType: 'video/mp4', robbuContentType: 'video/mp4', extension: 'mp4' },
  // A figurinha real chega da Robbu como octet-stream.
  WEBP: { mimeType: 'image/webp', robbuContentType: 'application/octet-stream', extension: 'webp' },
  UNKNOWN: {
    mimeType: 'application/octet-stream',
    robbuContentType: 'application/octet-stream',
    extension: 'bin',
  },
};

export function fileTypeInfo(type: DetectedFileType): FileTypeInfo {
  return FILE_TYPES[type];
}

/** Content-type "como a Robbu" a partir do mime real gravado em `media.mime_type`. */
export function robbuContentType(mimeType: string): string {
  const entry = Object.values(FILE_TYPES).find((info) => info.mimeType === mimeType);
  return entry?.robbuContentType ?? 'application/octet-stream';
}

/** Extensao do arquivo em MEDIA_DIR a partir do mime real gravado em `media.mime_type`. */
export function extensionForMime(mimeType: string): string {
  const entry = Object.values(FILE_TYPES).find((info) => info.mimeType === mimeType);
  return entry?.extension ?? 'bin';
}
