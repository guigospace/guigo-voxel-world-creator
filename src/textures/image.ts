import type { TextureDefinition } from '../core/types.js';

/** Raw pixels, row by row from the top, 4 bytes per pixel (canvas ImageData fits). */
export interface RgbaImage { width: number; height: number; data: Uint8Array | Uint8ClampedArray | readonly number[] }
export interface ImageTextureOptions {
  /** Palette size (default 16, up to 64). Fewer colours = lighter geometry. */
  colors?: number;
  /** Longest side in voxels (default 32, up to 128). Smaller images are never enlarged. */
  size?: number;
  /** Colour behind transparent pixels; by default the average of the visible ones. */
  background?: string;
  description?: string; tags?: string[]; mapping?: TextureDefinition['mapping']; glow?: boolean;
}
type Px = [number, number, number];
const toLinear = Float64Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
const toByte = (v: number): number => Math.max(0, Math.min(255, Math.round(255 * Math.pow(v, 1 / 2.2))));
const hex = (p: Px): string => `#${p.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const dist = (a: Px, b: Px): number => 0.3 * (a[0] - b[0]) ** 2 + 0.59 * (a[1] - b[1]) ** 2 + 0.11 * (a[2] - b[2]) ** 2;

/** Area average to w x h. `alpha` is the coverage of each result pixel. */
function downscale(img: RgbaImage, w: number, h: number): { px: Px; alpha: number }[] {
  const out: { px: Px; alpha: number }[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor((x * img.width) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * img.width) / w));
    const y0 = Math.floor((y * img.height) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * img.height) / h));
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const k = (j * img.width + i) * 4, al = img.data[k + 3]! / 255;
      r += toLinear[img.data[k]!]! * al; g += toLinear[img.data[k + 1]!]! * al; b += toLinear[img.data[k + 2]!]! * al; a += al;
    }
    out.push({ px: a ? [toByte(r / a), toByte(g / a), toByte(b / a)] : [0, 0, 0], alpha: a / ((x1 - x0) * (y1 - y0)) });
  }
  return out;
}
/** Median cut followed by a few k-means rounds. Deterministic. */
function palette(pixels: Px[], count: number): Px[] {
  let boxes: Px[][] = [pixels];
  while (boxes.length < count) {
    let best = -1, axis = 0, spread = 0;
    boxes.forEach((b, i) => {
      for (let c = 0; c < 3; c++) {
        let lo = 255, hi = 0;
        for (const p of b) { lo = Math.min(lo, p[c]!); hi = Math.max(hi, p[c]!); }
        const s = (hi - lo) * Math.sqrt(b.length);
        if (hi > lo && s > spread) { spread = s; best = i; axis = c; }
      }
    });
    if (best < 0) break;
    const sorted = boxes[best]!.slice().sort((a, b) => a[axis]! - b[axis]!);
    let cut = sorted.length >> 1;
    // never split equal values: both halves must differ
    while (cut < sorted.length && sorted[cut]![axis] === sorted[cut - 1]![axis]) cut++;
    if (cut === sorted.length) { cut = sorted.length >> 1; while (cut > 1 && sorted[cut]![axis] === sorted[cut - 1]![axis]) cut--; }
    boxes = [...boxes.slice(0, best), sorted.slice(0, cut), sorted.slice(cut), ...boxes.slice(best + 1)];
  }
  let colors = boxes.map(average);
  for (let round = 0; round < 6; round++) {
    const groups: Px[][] = colors.map(() => []);
    for (const p of pixels) groups[nearest(colors, p)]!.push(p);
    colors = groups.map((g, i) => (g.length ? average(g) : colors[i]!));
  }
  return colors;
}
const average = (b: Px[]): Px => [0, 1, 2].map((c) => b.reduce((s, p) => s + p[c]!, 0) / b.length) as Px;
function nearest(colors: Px[], p: Px): number {
  let best = 0, d = Infinity;
  colors.forEach((c, i) => { const k = dist(c, p); if (k < d) { d = k; best = i; } });
  return best;
}

/**
 * Turns an image into a JSON texture (pattern `image`, one pixel per voxel, repeated over the surface).
 * Register the result with `defineTexture` or `WorldEditor.setTexture`.
 */
export function textureFromImage(id: string, image: RgbaImage, options: ImageTextureOptions = {}): TextureDefinition {
  const { width, height, data } = image;
  if (!(width > 0 && height > 0) || data.length !== width * height * 4) throw new Error(`textureFromImage: expected ${width} x ${height} x 4 bytes of RGBA, got ${data.length}`);
  const size = Math.max(1, Math.min(128, Math.round(options.size ?? 32))), count = Math.max(1, Math.min(64, Math.round(options.colors ?? 16)));
  const k = Math.min(1, size / Math.max(width, height)), w = Math.max(1, Math.round(width * k)), h = Math.max(1, Math.round(height * k));
  const small = downscale(image, w, h), visible = small.filter((p) => p.alpha > 0.02).map((p) => p.px);
  if (!visible.length && !options.background) throw new Error('textureFromImage: the image is fully transparent; pass { background }');
  const bg: Px = options.background ? ([1, 3, 5].map((i) => parseInt(options.background!.slice(i, i + 2), 16)) as Px) : average(visible);
  if (bg.some((v) => !Number.isFinite(v))) throw new Error(`"${options.background}" is not a #RRGGBB colour`);
  const flat = small.map(({ px, alpha }) => px.map((v, c) => toByte(toLinear[v]! * alpha + toLinear[Math.round(bg[c]!)]! * (1 - alpha))) as Px);
  const colors = palette(flat, count), names = colors.map(hex), unique = [...new Set(names)];
  const pixels = flat.map((p) => unique.indexOf(names[nearest(colors, p)]!));
  return {
    id, description: options.description ?? `Image ${width}x${height} reduced to ${w}x${h}`, tags: options.tags ?? ['image', 'custom'], pattern: 'image', colors: unique,
    options: { width: w, pixels }, ...(options.mapping ? { mapping: options.mapping } : {}), ...(options.glow ? { glow: true } : {}),
  };
}
