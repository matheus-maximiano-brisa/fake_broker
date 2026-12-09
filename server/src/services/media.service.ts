import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env';
import { mediaRepository } from '../repositories/media.repository';
import { AppError } from '../shared/errors';
import { detectFileType, extensionForMime, fileTypeInfo, parseOggOpus } from '../shared/ogg-opus';
import { createSignedFileUrl } from '../shared/signed-url';
import type { MediaInspection, MediaKind, MediaPort, MediaRecord } from './contracts';

/** Mesmo teto do ms-agent. */
export const MEDIA_MAX_BYTES = 5 * 1024 * 1024;

export class MediaService implements MediaPort {
  /** Valida sem efeito colateral (a audio-reply usa antes de criar a mensagem). */
  inspect(bytes: Buffer, kind: MediaKind): MediaInspection {
    if (bytes.length > MEDIA_MAX_BYTES) {
      throw new AppError('MEDIA_TOO_LARGE', 413, 'Arquivo excede o limite de 5 MB');
    }
    if (kind === 'AUDIO') {
      const { durationMs } = parseOggOpus(bytes);
      return { kind, mimeType: 'audio/ogg', extension: 'ogg', sizeBytes: bytes.length, durationMs };
    }
    if (bytes.length === 0) throw new AppError('VALIDATION_ERROR', 400, 'Arquivo vazio');
    const info = fileTypeInfo(detectFileType(bytes));
    return {
      kind,
      mimeType: info.mimeType,
      extension: info.extension,
      sizeBytes: bytes.length,
      durationMs: null,
    };
  }

  /** Grava o arquivo em MEDIA_DIR e o registro em `media`; remove o arquivo se a insercao falhar. */
  save(input: { messageId: number; bytes: Buffer; kind: MediaKind }): MediaRecord {
    const inspection = this.inspect(input.bytes, input.kind);
    const id = randomUUID().replace(/-/g, '');
    const filePath = path.join(mediaDir(), `${id}.${inspection.extension}`);

    fs.mkdirSync(mediaDir(), { recursive: true });
    try {
      fs.writeFileSync(filePath, input.bytes, { flag: 'wx' });
      return mediaRepository.insert({
        id,
        messageId: input.messageId,
        kind: inspection.kind,
        mimeType: inspection.mimeType,
        sizeBytes: inspection.sizeBytes,
        durationMs: inspection.durationMs,
      });
    } catch (error) {
      fs.rmSync(filePath, { force: true });
      throw error;
    }
  }

  findById(id: string): MediaRecord | undefined {
    return mediaRepository.findById(id);
  }

  findByMessageIds(ids: number[]): Map<number, MediaRecord> {
    return mediaRepository.findByMessageIds(ids);
  }

  signedUrl(id: string): string {
    return createSignedFileUrl(id);
  }

  /** Caminho absoluto do arquivo, ou `404 MEDIA_NOT_FOUND` se o registro ou o arquivo nao existir. */
  resolveFile(id: string): { media: MediaRecord; filePath: string } {
    const media = mediaRepository.findById(id);
    if (!media) throw mediaNotFound();
    const extension = media.kind === 'AUDIO' ? 'ogg' : extensionForMime(media.mimeType);
    const filePath = path.join(mediaDir(), `${media.id}.${extension}`);
    if (!fs.existsSync(filePath)) throw mediaNotFound();
    return { media, filePath };
  }
}

function mediaDir(): string {
  return path.resolve(env.MEDIA_DIR);
}

export function mediaNotFound(): AppError {
  return new AppError('MEDIA_NOT_FOUND', 404, 'Midia nao encontrada');
}

export const mediaService = new MediaService();
