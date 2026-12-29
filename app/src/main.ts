/** Entry point of the visual editor. */
import { createWorld, hasGenerator, type WorldDocument } from '../../src/index.js';
import { App } from './app.js';
import { Brush } from './brush.js';
import { catalogPanel } from './catalog-panel.js';
import { el, toast } from './dom.js';
import { openFile, save } from './files.js';
import { inspector } from './inspector.js';
import { scenePanel } from './scene-panel.js';
import { terrainPanel } from './terrain-panel.js';
import { texturePanel } from './texture-panel.js';
import { topBar, viewTools } from './toolbar.js';
import { Viewport } from './viewport.js';
import { worldPanel } from './world-panel.js';

/** First scene: small, but shows what the package does. */
function welcome(): WorldDocument {
  const doc = createWorld({ name: 'Meu mundo', seed: 7, terrain: { preset: 'flat', size: [64, 64], edits: [{ type: 'path', points: [[0, 32], [0, 4], [-12, -2]], width: 3, texture: 'dirt_path' }] } });
  const put = (id: string, asset: string, x: number, z: number, rotation = 0, params = {}): void => { if (hasGenerator(asset)) doc.nodes.push({ id, asset, params: { seed: 3, ...params }, position: [x, 0, z], rotation, snap: true }); };
  put('casa', 'house', -12, -10); put('poco', 'well', 7, 2); put('arvore-1', 'tree', 12, -9); put('arvore-2', 'tree', -23, 4, 60, { seed: 5 }); put('arvore-3', 'tree', 19, 6, 120, { seed: 4, species: 'birch' }); put('poste', 'lamp-post', 3, 10); put('carroca', 'cart', 10, 13, 30);
  return doc;
}
function start(): void {
  const view = el('main', { className: 'view' }), viewport = new Viewport(view), app = new App(viewport), brush = new Brush(app), tools = viewTools(app, brush);
  view.append(...tools.root);
  const panels: [string, HTMLElement][] = [['Catálogo', catalogPanel(app)], ['Cena', scenePanel(app)], ['Terreno', terrainPanel(app, brush)], ['Mundo', worldPanel(app)], ['Texturas', texturePanel(app)]];
  const bodies = panels.map(([, p]) => el('div', { className: 'panel', hidden: true }, p)), tabs = panels.map(([name], i) => el('button', { type: 'button', onclick: () => open(i) }, name));
  const open = (i: number): void => { tabs.forEach((t, k) => t.classList.toggle('active', k === i)); bodies.forEach((b, k) => { b.hidden = k !== i; }); if (i !== 2 && brush.tool) brush.setTool(null); panels[i]![1].dispatchEvent(new Event('panel-shown')); };
  document.getElementById('app')!.append(topBar(app), el('aside', { className: 'left' }, el('nav', { className: 'tabs' }, ...tabs), ...bodies), view, el('aside', { className: 'right' }, inspector(app)));
  open(0);

  viewport.hooks = {
    click(hit, e) {
      if (app.mode === 'asset' || brush.tool) return;
      if (app.stamp) { if (hit) app.stampAt(hit.point.x, hit.point.z); return; }
      if (hit?.path) app.clickPath(hit.path, e.altKey); else app.select(null);
    },
    strokeStart: (hit) => brush.start(hit), strokeMove: (hit, drawing) => brush.move(hit, drawing), strokeEnd: () => brush.end(),
  };
  addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) && !/range|checkbox/.test((e.target as HTMLInputElement).type ?? ''), k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && k === 's') { e.preventDefault(); save(app); return; }
    if (typing || document.querySelector('.modal')) return;
    if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); app.redo(); } else if (ctrl && k === 'z') { e.preventDefault(); app.undo(); } else if (ctrl && k === 'd') { e.preventDefault(); app.duplicate(); }
    else if (ctrl) return;
    else if (k === 'delete' || k === 'backspace') app.remove();
    else if (k === 'f') app.frameSelection(); else if (k === 'w') tools.setMode('translate'); else if (k === 'e') tools.setMode('rotate');
    else if (k === 'escape') { if (app.stamp) app.setStamp(null); else if (brush.tool) brush.setTool(null); else if (app.mode === 'asset') app.showWorld(); else app.select(null); }
  });
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f?.name.endsWith('.json')) openFile(app, f); });

  const saved = App.recover();
  app.open(saved ?? welcome());
  if (saved) toast('Último projeto recuperado.');
  // handle for tests and curious users
  Object.assign(window, { voxelEditor: app });
}
try { start(); } catch (e) {
  console.error(e);
  document.getElementById('app')!.replaceChildren(el('p', { className: 'empty', style: 'grid-column:1/-1' }, `O editor não abriu: ${(e as Error).message}. Verifique se o navegador tem WebGL 2 ativo.`));
}
