/** Top bar and the floating controls over the view. */
import type { App } from './app.js';
import type { Brush } from './brush.js';
import { button, el, icon, type IconName } from './dom.js';
import { exportAs, openFile, photo, save } from './files.js';
import { assetName, WEATHER_LABELS } from './labels.js';
import { getGenerator, normalizeWeather, WEATHER_KINDS, type WeatherKind } from '../../src/index.js';

export function topBar(app: App): HTMLElement {
  const title = el('input', { type: 'text', className: 'title', value: app.doc.name, onchange: () => { app.doc.name = title.value.trim() || 'Mundo'; } });
  title.setAttribute('aria-label', 'Nome do projeto');
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { if (file.files?.[0]) openFile(app, file.files[0]); file.value = ''; } });
  const logo = icon('cube'); logo.style.color = 'var(--accent)';
  app.on('doc', () => { if (document.activeElement !== title) title.value = app.doc.name; });
  const exportButton = button('Exportar', () => menu(exportButton, [['Modelo 3D (.glb)', 'cube', () => exportAs(app, 'glb')], ['Módulo TypeScript (.ts)', 'file', () => exportAs(app, 'ts')], ['Dados para o jogo (.json)', 'file', () => exportAs(app, 'data')]]), { icon: 'save' });
  return el('header', { className: 'top' }, el('div', { className: 'brand' }, logo, el('span', { className: 'hide-narrow' }, 'Guigo Voxel')), title,
    button('', () => app.undo(), { icon: 'undo', title: 'Desfazer (Ctrl+Z)', className: 'ghost' }), button('', () => app.redo(), { icon: 'redo', title: 'Refazer (Ctrl+Shift+Z)', className: 'ghost' }),
    el('span', { className: 'spacer' }), file, button('Abrir', () => file.click(), { icon: 'open', className: 'ghost' }), button('Salvar', () => save(app), { icon: 'save', className: 'ghost', title: 'Salvar projeto (Ctrl+S)' }), button('Foto', () => { void photo(app); }, { icon: 'camera', className: 'ghost' }), exportButton);
}
function menu(anchor: HTMLElement, items: [string, IconName, () => void][]): void {
  const old = document.querySelector('.menu'); if (old) { old.remove(); return; }
  const r = anchor.getBoundingClientRect(), box = el('div', { className: 'menu', style: `top:${r.bottom + 5}px;right:${innerWidth - r.right}px` }, ...items.map(([label, i, fn]) => button(label, () => { box.remove(); fn(); }, { icon: i })));
  document.body.append(box);
  const close = (e: Event): void => { if (!box.contains(e.target as Node) && !anchor.contains(e.target as Node)) box.remove(); if (!box.isConnected) removeEventListener('pointerdown', close, true); };
  addEventListener('pointerdown', close, true);
}

export interface Tools { root: HTMLElement[]; setMode(m: 'translate' | 'rotate'): void }
export function viewTools(app: App, brush: Brush): Tools {
  const v = app.viewport;
  const move = button('', () => setMode('translate'), { icon: 'move', title: 'Mover (W)', className: 'ghost' }), turn = button('', () => setMode('rotate'), { icon: 'rotate', title: 'Girar (E)', className: 'ghost' });
  const setMode = (m: 'translate' | 'rotate'): void => { v.setGizmoMode(m); move.classList.toggle('active', m === 'translate'); turn.classList.toggle('active', m === 'rotate'); };
  setMode('translate');
  const hour = el('input', { type: 'range', min: '0', max: '24', step: '0.25', value: '10', oninput: () => v.setHour(hour.valueAsNumber), onchange: () => app.edit((e) => e.setWeather({ hour: hour.valueAsNumber })) }), cut = el('input', { type: 'range', min: '0', max: '100', step: '1', value: '100' });
  const weather = el('select', { title: 'Clima do mundo', onchange: () => app.edit((e) => e.setWeather({ kind: weather.value as WeatherKind })) }, ...WEATHER_KINDS.map((k) => el('option', { value: k }, WEATHER_LABELS[k])));
  const showWeather = (): void => { const w = normalizeWeather(app.doc.weather); weather.value = w.kind; hour.value = String(w.hour); v.setHour(w.hour); v.setWeather(w); };
  app.on('doc', showWeather); showWeather();
  /** Slider 100 = everything visible; below, a fraction of the height of what is shown. */
  const applyCut = (): void => { const k = cut.valueAsNumber / 100, b = k < 1 ? v.view.bounds(app.mode === 'world' ? app.selection ?? undefined : undefined) : null; v.setCut(b ? b.min.y + 0.05 + (b.max.y - b.min.y) * k : null); };
  cut.oninput = applyCut; app.on('selection', applyCut);
  const mode = el('div', { className: 'float mode' }), stats = el('div', { className: 'float stats hide-narrow' });
  const progressBar = el('div'), progress = el('div', { className: 'progress', hidden: true }, progressBar);
  v.onProgress = (p) => { progress.hidden = !p; if (p) progressBar.style.width = `${Math.round((p.done / p.total) * 100)}%`; };
  const refresh = (): void => {
    mode.hidden = app.mode === 'world' && !app.stamp && !brush.tool; mode.style.display = mode.hidden ? 'none' : '';
    if (app.mode === 'asset') mode.replaceChildren(el('span', {}, `Visualizando: ${assetName(getGenerator(app.preview!.asset))}`), button('Voltar ao mundo', () => app.showWorld()));
    else if (app.stamp) mode.replaceChildren(el('span', {}, `Colocando: ${assetName(getGenerator(app.stamp.asset))}. Clique no chão.`), button('Terminar', () => app.setStamp(null)));
    else if (brush.tool) mode.replaceChildren(el('span', {}, 'Pincel de terreno ativo'), button('Terminar', () => brush.setTool(null)));
  };
  app.on('mode', () => { cut.value = '100'; v.setCut(null); refresh(); }); app.on('tool', refresh); refresh();
  setInterval(() => { const i = v.renderInfo, s = v.view.stats; stats.textContent = `${s.models} ${s.models === 1 ? 'modelo' : 'modelos'} · ${(i.triangles / 1000).toFixed(0)} mil triângulos · ${i.calls} chamadas`; }, 600);
  return {
    setMode,
    root: [progress, mode, stats, el('div', { className: 'float tools' }, move, turn, button('', () => app.frameSelection(), { icon: 'frame', title: 'Enquadrar (F)', className: 'ghost' }), el('span', { className: 'sep' }), el('label', { title: 'Abaixe para ver por dentro' }, 'Corte', cut), el('label', { title: 'Hora do dia' }, 'Hora', hour), el('label', {}, 'Clima', weather))],
  };
}
