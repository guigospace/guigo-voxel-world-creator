/** Texture samples on canvas and the texture picker. */
import { getTexture, hasTexture, listTextures, textureSampler, type TextureRef } from '../../src/index.js';
import { button, el, modal } from './dom.js';

const byte = (v: number): number => Math.min(255, Math.round(255 * Math.pow(Math.max(0, v), 1 / 2.2)));
/** Draws `w` x `h` voxels of a texture, seen the way it is normally used (wall or floor). */
export function drawTexture(canvas: HTMLCanvasElement, ref: TextureRef, w = 24, h = w): void {
  const id = typeof ref === 'string' ? ref : ref.id;
  canvas.width = w; canvas.height = h;
  if (!hasTexture(id)) return;
  const forced = typeof ref === 'string' ? undefined : ref.mapping, mapping = forced && forced !== 'auto' ? forced : id.startsWith('#') ? 'wall' : (getTexture(id).mapping ?? 'wall');
  const s = textureSampler(ref), ctx = canvas.getContext('2d')!, img = ctx.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = h - 1 - j, c = mapping === 'wall' ? s.sample(i, v, 0) : mapping === 'top' ? s.sample(i, 0, v) : s.sample(v, 0, i), k = (j * w + i) * 4;
    img.data[k] = byte(c[0]); img.data[k + 1] = byte(c[1]); img.data[k + 2] = byte(c[2]); img.data[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
export function swatch(ref: TextureRef, size = 24): HTMLCanvasElement { const c = el('canvas', { className: 'swatch' }); drawTexture(c, ref, size); return c; }
export const textureLabel = (ref: TextureRef): string => { const id = typeof ref === 'string' ? ref : ref.id; return `${id.replace(/_/g, ' ')}${typeof ref !== 'string' && ref.tint ? ` · ${ref.tint}` : ''}`; };

/** Searchable grid of swatches. */
export function textureGrid(onPick: (id: string) => void): { root: HTMLElement; refresh(): void } {
  const grid = el('div', { className: 'swatches' }), search = el('input', { type: 'search', placeholder: 'Buscar textura (em inglês: brick, wood...)', oninput: () => refresh() });
  const refresh = (): void => { grid.replaceChildren(...listTextures(search.value).filter((t) => t.id !== 'lab_draft').map((t) => { const b = el('button', { type: 'button', title: t.description ?? t.id, onclick: () => onPick(t.id) }, swatch(t.id), t.id.replace(/_/g, ' ')); return b; })); if (!grid.children.length) grid.append(el('p', { className: 'muted' }, 'Nenhuma textura encontrada.')); };
  refresh();
  return { root: el('div', { className: 'stack' }, search, grid), refresh };
}
export function pickTexture(current: TextureRef, done: (ref: TextureRef) => void): void {
  const now = typeof current === 'string' ? { id: current } : current;
  const color = el('input', { type: 'color', value: /^#/.test(now.id) ? now.id.toLowerCase() : '#a0703a' }), tint = el('input', { type: 'color', value: (now.tint ?? '#ffffff').toLowerCase() });
  const finish = (id: string): void => { m.close(); done(tint.value === '#ffffff' ? id : { ...now, id, tint: tint.value.toUpperCase() }); };
  const m = modal('Escolher textura', textureGrid(finish).root, [
    el('span', { className: 'muted small' }, 'Tingir com'), tint, el('span', { className: 'grow' }), el('span', { className: 'muted small' }, 'ou cor lisa'), color, button('Usar cor', () => { m.close(); done(color.value.toUpperCase()); }),
  ]);
}
export function textureButton(value: TextureRef, onChange: (ref: TextureRef) => void): HTMLButtonElement {
  let ref = value;
  const b = el('button', { type: 'button', className: 'texture', onclick: () => pickTexture(ref, (r) => { ref = r; show(); onChange(r); }) });
  const show = (): void => { b.replaceChildren(swatch(ref), el('span', {}, textureLabel(ref))); };
  show();
  return b;
}
