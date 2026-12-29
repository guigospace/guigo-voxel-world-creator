/** Node-only: reads PNG files as textures. Not exported from the browser entry points. */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { textureFromImage, type ImageTextureOptions } from './image.js';
import type { TextureDefinition } from '../core/types.js';

export interface DecodedPng { width: number; height: number; data: Uint8Array }
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const MAX_PIXELS = 64_000_000;

/** Decodes 8-bit, non-interlaced PNG (grey, RGB, palette, with or without alpha) to RGBA. */
export function decodePng(file: Uint8Array): DecodedPng {
  const buf = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
  if (buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(4) !== 0x0d0a1a0a) throw new Error('Not a PNG file');
  let width = 0, height = 0, type = -1, palette: Buffer | null = null, alpha: Buffer | null = null;
  const data: Buffer[] = [];
  for (let p = 8; p + 12 <= buf.length;) {
    const length = buf.readUInt32BE(p), name = buf.toString('ascii', p + 4, p + 8), body = buf.subarray(p + 8, p + 8 + length);
    if (body.length < length) throw new Error(`Truncated PNG (chunk ${name})`);
    p += length + 12;
    if (name === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4); type = body[9]!;
      if (body[8] !== 8) throw new Error(`PNG with ${body[8]} bits per channel is not supported; save it as 8-bit`);
      if (!(type in CHANNELS)) throw new Error(`Invalid PNG colour type ${type}`);
      if (body[12]) throw new Error('Interlaced PNG is not supported; save it without interlacing');
      if (!width || !height || width * height > MAX_PIXELS) throw new Error(`PNG size ${width}x${height} is not supported`);
    } else if (name === 'PLTE') palette = body;
    else if (name === 'tRNS') alpha = body;
    else if (name === 'IDAT') data.push(body);
    else if (name === 'IEND') break;
  }
  if (type < 0 || !data.length) throw new Error('PNG without image data');
  if (type === 3 && !palette) throw new Error('Palette PNG without PLTE chunk');
  const n = CHANNELS[type]!, stride = width * n, raw = inflateSync(Buffer.concat(data), { maxOutputLength: (stride + 1) * height + 1024 });
  if (raw.length < (stride + 1) * height) throw new Error('PNG image data is incomplete');
  const px = unfilter(raw, stride, height, n), out = new Uint8Array(width * height * 4);
  // colour key transparency of grey and RGB images (16-bit values, low byte used)
  const key = alpha && type === 0 ? [alpha[1]!] : alpha && type === 2 ? [alpha[1]!, alpha[3]!, alpha[5]!] : null;
  for (let i = 0, s = 0, d = 0; i < width * height; i++, s += n, d += 4) {
    if (type === 3) {
      const c = px[s]!;
      if (c * 3 + 2 >= palette!.length) throw new Error(`PNG palette index ${c} out of range`);
      out[d] = palette![c * 3]!; out[d + 1] = palette![c * 3 + 1]!; out[d + 2] = palette![c * 3 + 2]!; out[d + 3] = alpha?.[c] ?? 255;
    } else {
      const grey = n < 3;
      out[d] = px[s]!; out[d + 1] = px[grey ? s : s + 1]!; out[d + 2] = px[grey ? s : s + 2]!;
      out[d + 3] = type === 4 ? px[s + 1]! : type === 6 ? px[s + 3]! : key && key.every((k, c) => px[s + c] === k) ? 0 : 255;
    }
  }
  return { width, height, data: out };
}
/** Undoes the per-row prediction filters. */
function unfilter(raw: Buffer, stride: number, height: number, bpp: number): Uint8Array {
  const out = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]!, src = y * (stride + 1) + 1, row = y * stride;
    if (f > 4) throw new Error(`Invalid PNG filter ${f}`);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? out[row + i - bpp]! : 0, b = y ? out[row + i - stride]! : 0, c = y && i >= bpp ? out[row + i - stride - bpp]! : 0;
      let add = 0;
      if (f === 1) add = a; else if (f === 2) add = b; else if (f === 3) add = (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[row + i] = (raw[src + i]! + add) & 255;
    }
  }
  return out;
}
/** Reads a PNG file and turns it into a texture definition (not registered yet). */
export const textureFromPng = (file: string, options: ImageTextureOptions & { id: string }): TextureDefinition => {
  const { id, ...rest } = options;
  try { return textureFromImage(id, decodePng(readFileSync(file)), rest); } catch (e) { throw new Error(`${file}: ${(e as Error).message}`); }
};
