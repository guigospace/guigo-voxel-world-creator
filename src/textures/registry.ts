import { getPattern, shade, toRgb, type PatternSample } from './patterns.js';
import type { RGB, TextureDefinition, TextureRef, TextureUse } from '../core/types.js';

const textures = new Map<string, TextureDefinition>();
const cache = new Map<string, TextureSampler>();
const HEX = /^#[0-9a-f]{6}$/i;

export interface TextureSampler { glow: boolean; glass: boolean; sample(x: number, y: number, z: number): RGB }

/** Checks a definition, throwing an error that says what to fix. */
export function validateTexture(def: TextureDefinition): void {
  if (!/^[a-z0-9]+(_[a-z0-9]+)*$/.test(def.id)) throw new Error(`Texture id "${def.id}" must be snake_case`);
  if (!Array.isArray(def.colors) || !def.colors.length) throw new Error(`Texture "${def.id}" needs at least one colour`);
  for (const c of [...def.colors, ...(def.accent ? [def.accent] : [])]) if (!HEX.test(c)) throw new Error(`Texture "${def.id}": "${c}" is not a #RRGGBB colour`);
  createSampler(def, {}, 1).sample(0, 0, 0);
}
/** Registers a texture. `replace` allows overriding an existing one. */
export function defineTexture(def: TextureDefinition, options: { replace?: boolean } = {}): TextureDefinition {
  if (textures.has(def.id) && !options.replace) throw new Error(`Texture "${def.id}" already exists (pass { replace: true } to override)`);
  validateTexture(def);
  textures.set(def.id, def);
  cache.clear();
  return def;
}
export const hasTexture = (id: string): boolean => HEX.test(id) || textures.has(id);
export const listTextures = (query = ''): TextureDefinition[] => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return [...textures.values()].filter((t) => words.every((w) => `${t.id} ${t.description ?? ''} ${(t.tags ?? []).join(' ')}`.toLowerCase().includes(w)));
};
export function getTexture(id: string): TextureDefinition {
  const t = textures.get(id);
  if (t) return t;
  const words = id.toLowerCase().split(/[_\s-]+/), near = [...textures.keys()].filter((k) => words.some((w) => w.length > 2 && k.includes(w))).slice(0, 8);
  throw new Error(`Unknown texture "${id}".${near.length ? ` Similar: ${near.join(', ')}` : ' Use listTextures().'}`);
}

function createPattern(def: TextureDefinition, seed: number): PatternSample {
  const colors = def.colors.map(toRgb);
  return getPattern(def.pattern).create({ colors, accent: def.accent ? toRgb(def.accent) : shade(colors[0]!, 0.55), options: def.options ?? {}, seed });
}
function createSampler(def: TextureDefinition, use: Omit<TextureUse, 'id'>, seed: number): TextureSampler {
  const fn = createPattern(def, seed);
  const mapping = use.mapping && use.mapping !== 'auto' ? use.mapping : (def.mapping ?? 'wall');
  const k = use.scale && use.scale > 0 ? 1 / use.scale : 1, tint = use.tint ? toRgb(use.tint) : null, f = use.shade ?? 1;
  const s = (n: number): number => (k === 1 ? n : Math.floor(n * k));
  return {
    glow: def.glow ?? false, glass: def.glass ?? false,
    sample(x, y, z) {
      const sx = s(x), sy = s(y), sz = s(z);
      const c = mapping === 'wall' ? fn(sx + sz, sy, sx, sy, sz) : mapping === 'top' ? fn(sx, sz, sx, sy, sz) : fn(sz, sx, sx, sy, sz);
      if (!tint && f === 1) return c;
      return [c[0] * (tint ? tint[0] : 1) * f, c[1] * (tint ? tint[1] : 1) * f, c[2] * (tint ? tint[2] : 1) * f];
    },
  };
}
/** Pattern function of a registered texture (or `#RRGGBB`), used by textures made of other textures. */
export function patternOf(id: string, seed: number): PatternSample {
  return createPattern(HEX.test(id) ? { id, pattern: 'solid', colors: [id] } : getTexture(id), seed);
}
/** Sampler for a reference; colours come out linear, as the engine expects. */
export function textureSampler(ref: TextureRef, seed = 1): TextureSampler {
  const key = `${typeof ref === 'string' ? ref : JSON.stringify(ref)}|${seed}`;
  let s = cache.get(key);
  if (!s) {
    const use: TextureUse = typeof ref === 'string' ? { id: ref } : ref;
    const def: TextureDefinition = HEX.test(use.id) ? { id: use.id, pattern: 'solid', colors: [use.id] } : getTexture(use.id);
    s = createSampler(def, use, seed);
    if (cache.size > 4000) cache.clear();
    cache.set(key, s);
  }
  return s;
}
