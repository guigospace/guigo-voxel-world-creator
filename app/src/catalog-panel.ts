/** Left tab: generators by category, with search. */
import { listGenerators, type Category } from '../../src/index.js';
import type { App } from './app.js';
import { debounce, el } from './dom.js';
import { assetName, CATEGORIES, matches } from './labels.js';
import { thumbnail } from './thumbs.js';

export function catalogPanel(app: App): HTMLElement {
  let category: Category | 'all' = 'all';
  const list = el('div'), chips = el('div', { className: 'chips' });
  const search = el('input', { type: 'search', placeholder: 'Buscar: casa, árvore, castelo...', oninput: debounce(() => refresh(), 120) });
  search.setAttribute('aria-label', 'Buscar no catálogo');
  const all = listGenerators().filter((g) => !g.id.startsWith('test-')), present = (Object.keys(CATEGORIES) as Category[]).filter((c) => all.some((g) => g.category === c));
  const refresh = (): void => {
    chips.replaceChildren(...(['all', ...present] as const).map((c) => el('button', { type: 'button', className: c === category ? 'active' : '', onclick: () => { category = c; refresh(); } }, c === 'all' ? 'Tudo' : CATEGORIES[c].name)));
    const groups = present.filter((c) => category === 'all' || c === category).map((c) => {
      const items = all.filter((g) => g.category === c && matches(g, search.value));
      if (!items.length) return null;
      return el('section', {}, el('div', { className: 'group-title' }, CATEGORIES[c].name, el('span', {}, String(items.length))), el('div', { className: 'cards' }, ...items.map((g) => {
        const thumb = el('div', { className: 'thumb' }, CATEGORIES[c].emoji);
        thumbnail(g, thumb);
        return el('button', { type: 'button', className: `card${app.preview?.asset === g.id ? ' active' : ''}`, title: g.description, onclick: () => app.showAsset(g.id), data: { asset: g.id } }, thumb, el('div', { className: 'label' }, assetName(g)));
      })));
    });
    list.replaceChildren(...groups.filter((g): g is HTMLElement => !!g));
    if (!list.children.length) list.append(el('p', { className: 'empty' }, 'Nada encontrado. Tente outra palavra.'));
  };
  app.on('mode', () => { for (const c of list.querySelectorAll<HTMLElement>('.card')) c.classList.toggle('active', c.dataset.asset === app.preview?.asset); });
  refresh();
  return el('div', { className: 'stack' }, search, chips, list);
}
