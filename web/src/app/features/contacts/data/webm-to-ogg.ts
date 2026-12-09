/**
 * Remux WebM (Opus) -> Ogg Opus sem recodificar, para o Chrome (que so grava WebM).
 * Le o OpusHead de `CodecPrivate` e os pacotes de `SimpleBlock`/`Block`; escreve paginas Ogg com
 * `granule = pre-skip + amostras acumuladas` (48 kHz), de modo que `(granule - pre-skip) / 48000`
 * (formula do server e do ms-agent) devolve a duracao gravada.
 */

export class WebmToOggError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WebmToOggError';
  }
}

// IDs EBML (com os bits marcadores, como aparecem no arquivo).
const ID_EBML = 0x1a45dfa3;
const ID_SEGMENT = 0x18538067;
const ID_TRACKS = 0x1654ae6b;
const ID_TRACK_ENTRY = 0xae;
const ID_TRACK_NUMBER = 0xd7;
const ID_CODEC_ID = 0x86;
const ID_CODEC_PRIVATE = 0x63a2;
const ID_CLUSTER = 0x1f43b675;
const ID_BLOCK_GROUP = 0xa0;
const ID_BLOCK = 0xa1;
const ID_SIMPLE_BLOCK = 0xa3;

/** Elementos mestres em que entramos; o resto e pulado pelo tamanho. */
const MASTER_IDS = new Set([ID_SEGMENT, ID_TRACKS, ID_TRACK_ENTRY, ID_CLUSTER, ID_BLOCK_GROUP]);

const DEFAULT_PRE_SKIP = 312;
const OPUS_SAMPLE_RATE = 48000;
const MAX_SEGMENTS_PER_PAGE = 255;
/** Agrupa no maximo ~1 s de audio (50 pacotes de 20 ms) por pagina. */
const MAX_PACKETS_PER_PAGE = 50;

interface Vint {
  value: number;
  length: number;
  /** tamanho desconhecido (todos os bits de dados em 1) */
  unknown: boolean;
}

/** Le um VINT EBML. `keepMarker` = true para IDs (o ID inclui o bit marcador). */
function readVint(data: Uint8Array, offset: number, keepMarker: boolean): Vint {
  if (offset >= data.length) throw new WebmToOggError('WebM truncado');
  const first = data[offset];
  let length = 1;
  let mask = 0x80;
  while (length <= 8 && (first & mask) === 0) {
    mask >>= 1;
    length++;
  }
  if (length > 8 || (keepMarker && length > 4)) throw new WebmToOggError('VINT invalido');
  if (offset + length > data.length) throw new WebmToOggError('WebM truncado');

  let value = keepMarker ? first : first & (mask - 1);
  let allOnes = (first & (mask - 1)) === mask - 1;
  for (let i = 1; i < length; i++) {
    const byte = data[offset + i];
    value = value * 256 + byte;
    if (byte !== 0xff) allOnes = false;
  }
  return { value, length, unknown: !keepMarker && allOnes };
}

function readUint(data: Uint8Array, start: number, size: number): number {
  let value = 0;
  for (let i = 0; i < size; i++) value = value * 256 + data[start + i];
  return value;
}

interface TrackInfo {
  number?: number;
  codecId?: string;
  codecPrivate?: Uint8Array;
}

interface ParsedWebm {
  opusHead?: Uint8Array;
  packets: Uint8Array[];
}

function parseWebm(data: Uint8Array): ParsedWebm {
  const tracks: TrackInfo[] = [];
  const blocks: { track: number; payload: Uint8Array }[] = [];
  let currentTrack: TrackInfo | undefined;
  let offset = 0;
  let sawEbmlHeader = false;

  while (offset < data.length) {
    const id = readVint(data, offset, true);
    const size = readVint(data, offset + id.length, false);
    const start = offset + id.length + size.length;

    if (id.value === ID_EBML) sawEbmlHeader = true;

    if (MASTER_IDS.has(id.value)) {
      if (id.value === ID_TRACK_ENTRY) {
        currentTrack = {};
        tracks.push(currentTrack);
      }
      // Entra no mestre (tamanho conhecido ou nao): os filhos vem em seguida.
      offset = start;
      continue;
    }

    if (size.unknown) throw new WebmToOggError('Elemento com tamanho desconhecido');
    const end = start + size.value;
    if (end > data.length) {
      // Ultimo bloco cortado (gravacao interrompida): ignora o resto.
      break;
    }

    switch (id.value) {
      case ID_TRACK_NUMBER:
        if (currentTrack) currentTrack.number = readUint(data, start, size.value);
        break;
      case ID_CODEC_ID:
        if (currentTrack) {
          currentTrack.codecId = new TextDecoder().decode(data.subarray(start, end));
        }
        break;
      case ID_CODEC_PRIVATE:
        if (currentTrack) currentTrack.codecPrivate = data.slice(start, end);
        break;
      case ID_SIMPLE_BLOCK:
      case ID_BLOCK: {
        const track = readVint(data, start, false);
        const flagsOffset = start + track.length + 2; // + timecode int16
        if (flagsOffset >= end) throw new WebmToOggError('Bloco invalido');
        if ((data[flagsOffset] & 0x06) !== 0) {
          throw new WebmToOggError('WebM com lacing nao suportado');
        }
        blocks.push({ track: track.value, payload: data.slice(flagsOffset + 1, end) });
        break;
      }
    }
    offset = end;
  }

  if (!sawEbmlHeader) throw new WebmToOggError('Arquivo nao e WebM');

  const opusTrack = tracks.find((track) => track.codecId === 'A_OPUS') ?? tracks[0];
  if (opusTrack?.codecId && opusTrack.codecId !== 'A_OPUS') {
    throw new WebmToOggError('Codec do WebM nao e Opus');
  }
  const packets = blocks
    .filter((block) => opusTrack?.number === undefined || block.track === opusTrack.number)
    .map((block) => block.payload)
    .filter((payload) => payload.length > 0);

  const head = opusTrack?.codecPrivate;
  const validHead =
    head && head.length >= 19 && new TextDecoder().decode(head.subarray(0, 8)) === 'OpusHead';
  return { opusHead: validHead ? head : undefined, packets };
}

/** Amostras (48 kHz) de um pacote Opus pelo byte TOC (RFC 6716, secao 3.1). */
export function opusPacketSamples(packet: Uint8Array): number {
  if (packet.length === 0) return 0;
  const toc = packet[0];
  const config = toc >> 3;
  let frameSamples: number;
  if (config < 12) {
    frameSamples = [480, 960, 1920, 2880][config % 4]; // SILK 10/20/40/60 ms
  } else if (config < 16) {
    frameSamples = [480, 960][config % 2]; // Hybrid 10/20 ms
  } else {
    frameSamples = [120, 240, 480, 960][config % 4]; // CELT 2.5/5/10/20 ms
  }
  const code = toc & 0x03;
  let frames: number;
  if (code === 0) frames = 1;
  else if (code === 1 || code === 2) frames = 2;
  else {
    if (packet.length < 2) throw new WebmToOggError('Pacote Opus invalido');
    frames = packet[1] & 0x3f;
  }
  return frameSamples * frames;
}

function defaultOpusHead(): Uint8Array {
  const head = new Uint8Array(19);
  const view = new DataView(head.buffer);
  head.set(new TextEncoder().encode('OpusHead'), 0);
  head[8] = 1; // versao
  head[9] = 1; // canais
  view.setUint16(10, DEFAULT_PRE_SKIP, true);
  view.setUint32(12, OPUS_SAMPLE_RATE, true);
  view.setInt16(16, 0, true); // ganho
  head[18] = 0; // mapping family
  return head;
}

function opusTags(): Uint8Array {
  const vendor = new TextEncoder().encode('fake_broker');
  const tags = new Uint8Array(8 + 4 + vendor.length + 4);
  const view = new DataView(tags.buffer);
  tags.set(new TextEncoder().encode('OpusTags'), 0);
  view.setUint32(8, vendor.length, true);
  tags.set(vendor, 12);
  view.setUint32(12 + vendor.length, 0, true); // sem comentarios
  return tags;
}

// CRC32 do Ogg: polinomio 0x04C11DB7, sem reflexao, valor inicial 0, sem xor final.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    table[i] = r >>> 0;
  }
  return table;
})();

function oggCrc(data: Uint8Array): number {
  let crc = 0;
  for (const byte of data) {
    crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ byte) & 0xff]) >>> 0;
  }
  return crc >>> 0;
}

const FLAG_BOS = 0x02;
const FLAG_EOS = 0x04;

function oggPage(
  packets: Uint8Array[],
  flags: number,
  granule: bigint,
  serial: number,
  sequence: number
): Uint8Array {
  const lacing: number[] = [];
  for (const packet of packets) {
    let remaining = packet.length;
    while (remaining >= 255) {
      lacing.push(255);
      remaining -= 255;
    }
    lacing.push(remaining);
  }
  if (lacing.length > MAX_SEGMENTS_PER_PAGE) throw new WebmToOggError('Pacote Opus grande demais');

  const bodySize = packets.reduce((sum, packet) => sum + packet.length, 0);
  const page = new Uint8Array(27 + lacing.length + bodySize);
  const view = new DataView(page.buffer);
  page.set([0x4f, 0x67, 0x67, 0x53], 0); // OggS
  page[4] = 0; // versao
  page[5] = flags;
  view.setBigInt64(6, granule, true);
  view.setUint32(14, serial, true);
  view.setUint32(18, sequence, true);
  view.setUint32(22, 0, true); // CRC calculado com o campo zerado
  page[26] = lacing.length;
  page.set(lacing, 27);
  let offset = 27 + lacing.length;
  for (const packet of packets) {
    page.set(packet, offset);
    offset += packet.length;
  }
  view.setUint32(22, oggCrc(page), true);
  return page;
}

function segmentsOf(packet: Uint8Array): number {
  return Math.floor(packet.length / 255) + 1;
}

/** Converte um WebM Opus (MediaRecorder do Chrome) em Ogg Opus. */
export async function webmToOgg(webm: Blob): Promise<Blob> {
  const data = new Uint8Array(await webm.arrayBuffer());
  const { opusHead, packets } = parseWebm(data);
  if (packets.length === 0) throw new WebmToOggError('WebM sem audio');

  const head = opusHead ?? defaultOpusHead();
  const preSkip = BigInt(
    new DataView(head.buffer, head.byteOffset, head.byteLength).getUint16(10, true)
  );
  const serial = crypto.getRandomValues(new Uint32Array(1))[0];

  const pages: Uint8Array[] = [];
  let sequence = 0;
  pages.push(oggPage([head], FLAG_BOS, 0n, serial, sequence++));
  pages.push(oggPage([opusTags()], 0, 0n, serial, sequence++));

  let granule = preSkip;
  let pagePackets: Uint8Array[] = [];
  let pageSegments = 0;
  for (const packet of packets) {
    const segments = segmentsOf(packet);
    if (
      pagePackets.length > 0 &&
      (pageSegments + segments > MAX_SEGMENTS_PER_PAGE ||
        pagePackets.length >= MAX_PACKETS_PER_PAGE)
    ) {
      pages.push(oggPage(pagePackets, 0, granule, serial, sequence++));
      pagePackets = [];
      pageSegments = 0;
    }
    pagePackets.push(packet);
    pageSegments += segments;
    granule += BigInt(opusPacketSamples(packet));
  }
  pages.push(oggPage(pagePackets, FLAG_EOS, granule, serial, sequence++));

  return new Blob(pages as BlobPart[], { type: 'audio/ogg' });
}
