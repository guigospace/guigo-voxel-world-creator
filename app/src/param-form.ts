/** Form built from a ParamSchema. */
import type { JsonValue, ParamSchema, ParamSpec, TextureRef } from '../../src/index.js';
import { button, el, randomSeed } from './dom.js';
import { paramName } from './labels.js';
import { textureButton } from './textures-ui.js';

export type Values = Record<string, JsonValue>;
const field = (name: string, title: string, control: Node, extra?: Node): HTMLElement => el('div', { className: 'field', title }, el('div', { className: 'name' }, el('span', {}, name), extra), control);

/** Slider and number box that stay in sync; `onChange` also runs while dragging. */
export function slider(name: string, value: number, o: { min: number; max: number; step?: number; title?: string; onChange: (v: number) => void }): HTMLElement {
  const step = o.step ?? (o.max - o.min > 50 ? 1 : o.max - o.min > 8 ? 0.1 : 0.05), round = (v: number): number => Math.round(v / step) * step, fix = (v: number): number => Number(v.toFixed(4));
  const range = el('input', { type: 'range', min: String(o.min), max: String(o.max), step: String(step), value: String(value) }), box = el('input', { type: 'number', min: String(o.min), max: String(o.max), step: String(step), value: String(fix(value)) });
  range.setAttribute('aria-label', name); box.setAttribute('aria-label', `${name} (valor)`);
  range.oninput = () => { box.value = String(fix(round(range.valueAsNumber))); o.onChange(Number(box.value)); };
  box.onchange = () => { if (!Number.isFinite(box.valueAsNumber)) return; const v = Math.min(o.max, Math.max(o.min, box.valueAsNumber)); box.value = String(v); range.value = String(v); o.onChange(v); };
  return field(name, o.title ?? '', el('div', { className: 'slider' }, range, box));
}
export function selectField(name: string, value: string, options: readonly (string | [string, string])[], onChange: (v: string) => void, title = ''): HTMLElement {
  const s = el('select', { onchange: () => onChange(s.value) }, ...options.map((o) => { const [v, label] = typeof o === 'string' ? [o, o.replace(/-/g, ' ')] : o; return el('option', { value: v, selected: v === value }, label); }));
  s.setAttribute('aria-label', name);
  return field(name, title, s);
}
export function checkbox(label: string, value: boolean, onChange: (v: boolean) => void, title = ''): HTMLElement {
  const c = el('input', { type: 'checkbox', checked: value, onchange: () => onChange(c.checked) });
  return el('label', { className: 'check', title }, c, label);
}
export function jsonField(name: string, value: JsonValue, onChange: (v: JsonValue) => void, title = '', rows = 3): HTMLElement {
  const area = el('textarea', { value: JSON.stringify(value, null, rows > 6 ? 1 : 0), rows, spellcheck: false });
  area.oninput = () => { try { JSON.parse(area.value); area.classList.remove('bad'); } catch { area.classList.add('bad'); } };
  area.onchange = () => { try { onChange(JSON.parse(area.value) as JsonValue); } catch { /* the red border shows it */ } };
  return field(name, title, area);
}
export function seedField(value: number, onChange: (seed: number) => void): HTMLElement {
  const box = el('input', { type: 'number', min: '0', step: '1', value: String(value) });
  box.setAttribute('aria-label', 'Semente');
  box.onchange = () => { if (Number.isFinite(box.valueAsNumber)) onChange(Math.abs(Math.floor(box.valueAsNumber))); };
  return field('Semente', 'O mesmo número gera sempre o mesmo resultado', el('div', { className: 'row' }, box, button('', () => { const s = randomSeed(); box.value = String(s); onChange(s); }, { icon: 'dice', title: 'Sortear outra variação' })));
}
function control(key: string, spec: ParamSpec, value: JsonValue, set: (v: JsonValue) => void): HTMLElement {
  const name = paramName(key), title = `${key}: ${spec.description}`;
  switch (spec.type) {
    case 'number': case 'int': return slider(name, value as number, { min: spec.min, max: spec.max, title, ...(spec.type === 'int' ? { step: 1 } : {}), onChange: set });
    case 'boolean': return checkbox(name, value as boolean, set, title);
    case 'enum': return selectField(name, value as string, spec.options, set, title);
    case 'texture': return field(name, title, textureButton(value as TextureRef, (r) => set(r as unknown as JsonValue)));
    case 'json': return jsonField(name, value, set, title);
    case 'string': { const i = el('input', { type: 'text', value: value as string, onchange: () => set(i.value) }); return field(name, title, i); }
  }
}
/** `resolved` = current values with defaults filled in; `onChange` receives the changed key. */
export function paramForm(schema: ParamSchema, resolved: Record<string, unknown>, onChange: (key: string, value: JsonValue) => void): HTMLElement {
  return el('div', { className: 'stack' }, ...Object.entries(schema).map(([key, spec]) => control(key, spec, resolved[key] as JsonValue, (v) => onChange(key, v))));
}
