/** Small DOM helpers. */
type Child = Node | string | null | undefined | false;
type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'style' | 'children'>> & { style?: string; data?: Record<string, string> };

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag), { style, data, ...rest } = props;
  Object.assign(node, rest);
  if (style) node.setAttribute('style', style);
  if (data) Object.assign(node.dataset, data);
  node.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  return node;
}
/** replaceChildren that skips empty values. */
export const fill = (node: HTMLElement, ...children: Child[]): void => node.replaceChildren(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
const ICONS = {
  undo: 'M4 8h10a5 5 0 0 1 0 10h-4M4 8l4-4M4 8l4 4', redo: 'M20 8H10a5 5 0 0 0 0 10h4M20 8l-4-4M20 8l-4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4', dice: 'M4 4h16v16H4zM8.5 8.5v.01M15.5 8.5v.01M12 12v.01M8.5 15.5v.01M15.5 15.5v.01', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  eyeOff: 'M3 3l18 18M10 6a9 9 0 0 1 12 6 13 13 0 0 1-3 4M6 7a13 13 0 0 0-4 5s4 7 10 7a9 9 0 0 0 4-1', chevron: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18',
  move: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3', rotate: 'M20 12a8 8 0 1 1-3-6.2M20 3v5h-5', frame: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z', open: 'M3 6h6l2 2h10v11H3z', save: 'M12 4v11M7 11l5 5 5-5M4 20h16', cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', file: 'M6 3h8l5 5v13H6zM14 3v5h5',
} as const;
export type IconName = keyof typeof ICONS;
export function icon(name: IconName): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  path.setAttribute('d', ICONS[name]); svg.append(path);
  return svg;
}
interface ButtonOptions { icon?: IconName; title?: string; className?: string; disabled?: boolean }
export function button(label: string, onclick: (e: MouseEvent) => void, o: ButtonOptions = {}): HTMLButtonElement {
  const b = el('button', { type: 'button', className: `${o.className ?? ''}${label ? '' : ' icon'}`, title: o.title ?? '', disabled: o.disabled ?? false, onclick }, o.icon ? icon(o.icon) : null, label);
  if (!label && o.title) b.setAttribute('aria-label', o.title);
  return b;
}
export function toast(message: string, error = false): void {
  let host = document.querySelector('.toasts');
  if (!host) { host = el('div', { className: 'toasts' }); host.setAttribute('role', 'status'); document.body.append(host); }
  const t = el('div', { className: `toast${error ? ' error' : ''}` }, message);
  host.append(t);
  while (host.children.length > 3) host.firstChild!.remove();
  setTimeout(() => t.remove(), error ? 7000 : 3000);
}
/** Runs an action and shows its error instead of failing silently. */
export function attempt<T>(fn: () => T): T | undefined {
  try { return fn(); } catch (e) { console.error(e); toast((e as Error).message, true); return undefined; }
}
export function modal(title: string, body: Node, footer: Node[] = []): { close(): void } {
  const close = (): void => { box.remove(); removeEventListener('keydown', key, true); };
  const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const box = el('div', { className: 'modal', onpointerdown: (e) => { if (e.target === box) close(); } },
    el('div', { className: 'box' }, el('header', {}, el('h2', { className: 'grow' }, title), button('', close, { icon: 'close', title: 'Fechar', className: 'ghost' })), el('div', { className: 'body' }, body), footer.length ? el('footer', {}, ...footer) : null));
  addEventListener('keydown', key, true);
  document.body.append(box);
  return { close };
}
/** Asks inside the page: embedded browsers often block the native confirm(). */
export function ask(title: string, text: string, yes: string, onYes: () => void): void {
  const m = modal(title, el('p', {}, text), [button('Cancelar', () => m.close()), button(yes, () => { m.close(); onYes(); }, { className: 'primary' })]);
}
export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number): (...a: A) => void {
  let t = 0;
  return (...a) => { clearTimeout(t); t = window.setTimeout(() => fn(...a), ms); };
}
export const randomSeed = (): number => 1 + Math.floor(Math.random() * 99_999);
