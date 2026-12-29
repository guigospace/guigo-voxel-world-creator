import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { afterAll, describe, expect, it } from 'vitest';
import { compileBlueprint, defineTexture, getTexture, listPatterns, listTextures, swatchBlueprint, textureFromImage, textureSampler, textureSwatches, type RgbaImage } from '../src/index.js';
import { decodePng, textureFromPng } from '../src/textures/png.js';
import { encodePng } from '../src/preview/png.js';

const dir = mkdtempSync(join(tmpdir(), 'voxel-textures-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Test-only encoder for any colour type; `filter` uses the same filter on every row. */
function png(width: number, height: number, type: number, channels: number, raw: number[], extra: [string, number[]][] = [], filter = 0, header: Partial<{ depth: number; interlace: number }> = {}): Buffer {
  const chunk = (name: string, data: Buffer): Buffer => { const b = Buffer.concat([Buffer.from(name), data]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(data.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([header.depth ?? 8, type, 0, 0, header.interlace ?? 0], 8);
  const s = width * channels, rows: number[] = [];
  for (let y = 0; y < height; y++) {
    rows.push(filter);
    for (let i = 0; i < s; i++) {
      const a = i >= channels ? raw[y * s + i - channels]! : 0, b = y ? raw[(y - 1) * s + i]! : 0, c = y && i >= channels ? raw[(y - 1) * s + i - channels]! : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c), paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      rows.push((raw[y * s + i]! - [0, a, b, (a + b) >> 1, paeth][filter]!) & 255);
    }
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), ...extra.map(([n, d]) => chunk(n, Buffer.from(d))), chunk('IDAT', deflateSync(Buffer.from(rows))), chunk('IEND', Buffer.alloc(0))]);
}

describe('texture library', () => {
  it('every texture compiles, is deterministic and gives valid colours', () => {
    expect(listTextures().length).toBeGreaterThan(150);
    for (const t of listTextures()) {
      const v = compileBlueprint(swatchBlueprint(t.id, { size: 1.6 }));
      expect(v.cells.size, t.id).toBeGreaterThan(500);
      for (const c of v.cells.values()) for (const k of c.color) if (!(k >= 0 && k <= 1.6)) throw new Error(`${t.id}: colour ${c.color.join()}`);
      const a = textureSampler(t.id).sample(-7, 3, 11);
      expect(textureSampler({ id: t.id }).sample(-7, 3, 11), t.id).toEqual(a);
      expect(JSON.parse(JSON.stringify(t))).toEqual(t);
    }
  }, 30_000);
  it('has the expected patterns, all of them documented', () => {
    const ids = listPatterns().map((p) => p.id);
    for (const id of ['herringbone', 'basket', 'hexagons', 'wallpaper', 'mosaic', 'parquet', 'scales', 'carved', 'weathering', 'gradient', 'composite']) expect(ids).toContain(id);
    for (const p of listPatterns()) expect(p.description.length).toBeGreaterThan(5);
  });
  it('herringbone pieces never overlap: each one has width x length voxels', () => {
    defineTexture({ id: 'test_herring', pattern: 'herringbone', colors: Array.from({ length: 64 }, (_, i) => `#${(i * 4).toString(16).padStart(2, '0')}8080`), options: { width: 1, length: 4, gap: 0 } });
    const s = textureSampler('test_herring'), at = (x: number, y: number): string => s.sample(x, y, 0).join();
    for (let i = -8; i < 8; i++) { const k = (((i - 2) % 8) + 8) % 8; if (k < 3) expect(at(i, 2)).toBe(at(i + 1, 2)); }
  });
  it('composite covers part of the base and stops recursion', () => {
    defineTexture({ id: 'test_layered', pattern: 'composite', colors: ['#000000'], options: { base: '#000000', layers: [{ texture: '#FFFFFF', mask: 'patches', amount: 0.5 }] } });
    const s = textureSampler('test_layered');
    let white = 0; for (let x = 0; x < 60; x++) for (let y = 0; y < 60; y++) white += s.sample(x, y, 0)[0] > 0.5 ? 1 : 0;
    expect(white / 3600).toBeGreaterThan(0.25); expect(white / 3600).toBeLessThan(0.75);
    defineTexture({ ...getTexture('test_layered'), options: { base: 'test_layered', layers: [] } }, { replace: true });
    expect(() => textureSampler('test_layered')).toThrow(/nested/);
    expect(() => defineTexture({ id: 'test_bad', pattern: 'composite', colors: ['#000000'], options: { base: 'stone', layers: [{ texture: 'moss', mask: 'zebra' }] } })).toThrow(/Available: patches/);
    defineTexture({ id: 'test_layered', pattern: 'solid', colors: ['#000000'] }, { replace: true });
  });
  it('swatches show each texture once', () => {
    const doc = textureSwatches(['stone', 'grass', '#FF0000']);
    expect(doc.nodes.map((n) => n.name)).toEqual(['stone', 'grass', '#FF0000']);
    expect(() => textureSwatches(['nope'])).toThrow(/nope/);
  });
});
describe('image textures', () => {
  const image = (w: number, h: number, fn: (x: number, y: number) => number[]): RgbaImage => ({ width: w, height: h, data: Uint8Array.from(Array.from({ length: w * h }, (_, i) => fn(i % w, Math.floor(i / w))).flat()) });
  it('keeps small images exact, top row first', () => {
    const t = textureFromImage('test_exact', image(2, 2, (x, y) => (y === 0 ? (x ? [0, 255, 0, 255] : [255, 0, 0, 255]) : [0, 0, 255, 255])));
    defineTexture(t);
    const s = textureSampler('test_exact');
    expect(s.sample(0, 1, 0)).toEqual([1, 0, 0]); expect(s.sample(1, 1, 0)).toEqual([0, 1, 0]); expect(s.sample(0, 0, 0)).toEqual([0, 0, 1]);
  });
  it('downscales and limits the palette', () => {
    const t = textureFromImage('test_photo', image(200, 100, (x, y) => [x, y * 2, (x * y) % 256, 255]), { colors: 8, size: 24 });
    expect(t.options!.width).toBe(24); expect((t.options!.pixels as number[]).length).toBe(24 * 12);
    expect(t.colors.length).toBeGreaterThan(4); expect(t.colors.length).toBeLessThanOrEqual(8);
    expect(textureFromImage('test_photo', image(200, 100, (x, y) => [x, y * 2, (x * y) % 256, 255]), { colors: 8, size: 24 })).toEqual(t);
  });
  it('handles transparency and bad input', () => {
    const t = textureFromImage('test_alpha', image(4, 4, (x) => (x < 2 ? [255, 0, 0, 255] : [0, 255, 0, 0])), { background: '#0000FF' });
    expect(t.colors.sort()).toEqual(['#0000FF', '#FF0000']);
    expect(() => textureFromImage('x', image(2, 2, () => [0, 0, 0, 0]))).toThrow(/transparent/);
    expect(() => textureFromImage('x', { width: 2, height: 2, data: [1, 2, 3] })).toThrow(/expected 2 x 2/);
  });
});
describe('PNG', () => {
  it('round trip with the preview encoder', () => {
    const rgb = Uint8Array.from({ length: 13 * 7 * 3 }, (_, i) => (i * 37) % 256), d = decodePng(encodePng(13, 7, rgb));
    expect([d.width, d.height]).toEqual([13, 7]);
    for (let i = 0; i < 13 * 7; i++) { expect([...d.data.subarray(i * 4, i * 4 + 3)]).toEqual([...rgb.subarray(i * 3, i * 3 + 3)]); expect(d.data[i * 4 + 3]).toBe(255); }
  });
  it('reads every filter and colour type', () => {
    const raw = Array.from({ length: 5 * 4 * 4 }, (_, i) => (i * 53 + 7) % 256);
    for (let f = 0; f <= 4; f++) expect([...decodePng(png(5, 4, 6, 4, raw, [], f)).data], `filter ${f}`).toEqual(raw);
    expect([...decodePng(png(2, 1, 0, 1, [10, 200])).data]).toEqual([10, 10, 10, 255, 200, 200, 200, 255]);
    expect([...decodePng(png(1, 1, 4, 2, [10, 99])).data]).toEqual([10, 10, 10, 99]);
    expect([...decodePng(png(2, 1, 3, 1, [1, 0], [['PLTE', [1, 2, 3, 4, 5, 6]], ['tRNS', [0]]])).data]).toEqual([4, 5, 6, 255, 1, 2, 3, 0]);
  });
  it('explains what it cannot read', () => {
    expect(() => decodePng(Buffer.from('GIF89a'))).toThrow(/Not a PNG/);
    expect(() => decodePng(png(1, 1, 0, 1, [0], [], 0, { depth: 16 }))).toThrow(/16 bits/);
    expect(() => decodePng(png(1, 1, 0, 1, [0], [], 0, { interlace: 1 }))).toThrow(/Interlaced/);
  });
  it('textureFromPng reads a file', () => {
    const file = join(dir, 'a.png'); writeFileSync(file, encodePng(2, 1, Uint8Array.from([255, 0, 0, 0, 0, 255])));
    const t = textureFromPng(file, { id: 'test_file', mapping: 'top' });
    expect(t.mapping).toBe('top'); expect(t.colors).toHaveLength(2);
    expect(() => textureFromPng(join(dir, 'none.png'), { id: 'x' })).toThrow(/none\.png/);
  });
});
