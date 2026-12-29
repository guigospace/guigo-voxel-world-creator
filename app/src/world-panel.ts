/** Left tab: whole world from a few choices, new projects and the world map. */
import * as api from '../../src/index.js';
import type { App } from './app.js';
import { ask, attempt, button, el, randomSeed, toast } from './dom.js';
import { CATEGORIES } from './labels.js';
import { checkbox, seedField, selectField, slider } from './param-form.js';
import { presetOptions } from './terrain-panel.js';

const SETTLEMENTS: [string, string, number, number][] = [['village', 'Vilas', 1, 5], ['town', 'Cidades pequenas', 0, 3], ['city', 'Cidades grandes', 0, 1], ['fortress', 'Fortalezas', 0, 3], ['harbor', 'Portos', 0, 2]];
type Generate = (o: Record<string, unknown>) => api.WorldDocument;

export function worldPanel(app: App): HTMLElement {
  const o = { seed: randomSeed(), size: 256, terrain: 'hills', pois: 4, nature: 1, roads: true, places: Object.fromEntries(SETTLEMENTS.map(([id, , n]) => [id, n])) as Record<string, number> };
  const generate = (api as unknown as { generateWorld?: Generate }).generateWorld;
  const replace = (go: () => void): void => { if (app.doc.nodes.length) ask('Substituir o mundo aberto?', 'O mundo atual sai da tela. Salve antes, se quiser guardar.', 'Substituir', go); else go(); };
  const run = (): void => {
    if (!generate) return;
    toast('Gerando o mundo...');
    // lets the message appear before the page gets busy
    setTimeout(() => attempt(() => {
      const doc = generate({ name: `Mundo ${o.seed}`, seed: o.seed, size: o.size, terrain: o.terrain, settlements: Object.fromEntries(Object.entries(o.places).filter(([id, n]) => n > 0 && api.hasGenerator(id))), pois: o.pois, nature: o.nature, roads: o.roads });
      app.open(doc);
      const skipped = Array.isArray(doc.meta?.warnings) ? doc.meta.warnings.length : 0;
      if (skipped) toast(`Mundo pronto. ${skipped} item(ns) não couberam: tente um mapa maior.`);
    }), 40);
  };
  const root = el('div', { className: 'stack' });
  const seed = el('div'), drawSeed = (): void => seed.replaceChildren(seedField(o.seed, (s) => { o.seed = s; }));
  drawSeed();
  root.append(el('h2', {}, 'Gerar mundo'),
    ...(generate ? [
      selectField('Terreno', o.terrain, presetOptions(), (v) => { o.terrain = v; }), slider('Tamanho (m)', o.size, { min: 64, max: 800, step: 16, title: 'Cidades grandes precisam de 600 m ou mais', onChange: (v) => { o.size = v; } }), seed,
      ...SETTLEMENTS.filter(([id]) => api.hasGenerator(id)).map(([id, name, n, max]) => slider(name, n, { min: 0, max, step: 1, onChange: (v) => { o.places[id] = v; } })),
      slider('Pontos de interesse', o.pois, { min: 0, max: 20, step: 1, onChange: (v) => { o.pois = v; } }), slider('Vegetação', o.nature, { min: 0, max: 2.5, step: 0.1, onChange: (v) => { o.nature = v; } }), checkbox('Estradas entre os lugares', true, (v) => { o.roads = v; }),
      el('div', { className: 'row' }, button('Gerar', () => replace(run), { className: 'primary grow', icon: 'cube' }), button('Sortear', () => replace(() => { o.seed = randomSeed(); drawSeed(); run(); }), { icon: 'dice' })),
    ] : [el('p', { className: 'muted' }, 'O gerador de mundos não está disponível nesta versão.')]),
    el('hr'), el('h2', {}, 'Começar do zero'),
    el('div', { className: 'row wrap' }, button('Terreno plano', () => replace(() => app.open(api.createWorld({ name: 'Novo mundo', terrain: { preset: 'flat', size: [96, 96] } })))), button('Sem terreno', () => replace(() => app.open(api.createWorld({ name: 'Novo mundo' }))))));
  if (api.hasGenerator('world-map')) root.append(el('hr'), el('h2', {}, `${CATEGORIES.worldmap.name} em diorama`), el('p', { className: 'muted small' }, 'Miniatura de um mundo sobre a mesa: continentes, castelos e florestas.'), button('Montar um mapa', () => app.showAsset('world-map', { seed: randomSeed() }), { icon: 'plus' }));
  return root;
}
