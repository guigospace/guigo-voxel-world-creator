/** Left tab: outliner of the document. */
import { getGenerator, hasGenerator, type SceneNode } from '../../src/index.js';
import { describe, type App } from './app.js';
import { button, el, icon } from './dom.js';

const PAGE = 120;
export function scenePanel(app: App): HTMLElement {
  const tree = el('div', { className: 'tree' }), open = new Set<string>(), limits = new Map<string, number>(), root = el('div', { className: 'stack' });
  const isGroup = (n: SceneNode): boolean => !!n.children || (!!n.asset && hasGenerator(n.asset) && getGenerator(n.asset).kind === 'composer');
  const rows = (nodes: SceneNode[], prefix: string, depth: number, out: Node[]): void => {
    const limit = limits.get(prefix) ?? PAGE;
    for (const n of nodes.slice(0, limit)) {
      const path = prefix + n.id, group = isGroup(n), expanded = open.has(path) && !!n.children, hidden = app.hidden.has(path);
      const toggle = (e: Event): void => {
        e.stopPropagation();
        if (expanded) { open.delete(path); refresh(); return; }
        open.add(path);
        // the pieces of a composer only enter the document when it is expanded
        if (!n.children) app.edit((ed) => ed.expand(path)); else refresh();
      };
      const chev = group ? el('button', { type: 'button', className: `chev${expanded ? ' open' : ''}`, onclick: toggle, title: expanded ? 'Recolher' : n.children ? 'Mostrar peças' : 'Expandir em peças editáveis' }, icon('chevron')) : el('span', { style: 'width:20px;flex:none' });
      const eye = el('button', { type: 'button', title: hidden ? 'Mostrar' : 'Ocultar', onclick: (e) => { e.stopPropagation(); app.toggleHidden(path); } }, icon(hidden ? 'eyeOff' : 'eye'));
      out.push(el('div', { className: `node${app.selection === path ? ' selected' : ''}${hidden ? ' off' : ''}`, style: `padding-left:${4 + depth * 13}px`, data: { path }, onclick: () => { app.showWorld(); app.select(path); }, ondblclick: () => { app.showWorld(); app.select(path); app.frameSelection(); } },
        chev, el('span', { className: 'name' }, n.name ?? n.id), el('span', { className: 'kind' }, describe(n)), eye));
      if (expanded) rows(n.children!, `${path}/`, depth + 1, out);
    }
    if (nodes.length > limit) out.push(button(`Mostrar mais ${Math.min(PAGE, nodes.length - limit)} de ${nodes.length - limit}`, () => { limits.set(prefix, limit + PAGE); refresh(); }, { className: 'ghost' }));
  };
  const refresh = (): void => {
    if (root.parentElement?.hidden) return;
    const out: Node[] = [];
    rows(app.doc.nodes, '', 0, out);
    tree.replaceChildren(...out);
    root.replaceChildren(app.doc.nodes.length ? tree : el('div', { className: 'empty' }, el('p', {}, 'O mundo ainda não tem objetos.'), el('p', {}, 'Escolha algo no Catálogo ou gere um mundo inteiro na aba Mundo.')));
  };
  app.on('doc', refresh);
  app.on('selection', () => {
    const s = app.selection;
    if (s) for (const p of parents(s)) if (app.doc.nodes.length) open.add(p);
    refresh();
    tree.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
  });
  root.addEventListener('panel-shown', refresh);
  return root;
}
const parents = (path: string): string[] => { const p = path.split('/'); return p.slice(0, -1).map((_, i) => p.slice(0, i + 1).join('/')); };
