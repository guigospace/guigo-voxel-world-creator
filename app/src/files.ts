/** Open, save and export. */
import { exportGLB, exportTypeScript, loadWorld, saveWorld, sceneData } from '../../src/index.js';
import type { App } from './app.js';
import { attempt, el, toast } from './dom.js';

function download(name: string, data: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type })), a = el('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20_000);
}
const fileName = (app: App): string => app.doc.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mundo';

export const save = (app: App): void => { attempt(() => { download(`${fileName(app)}.json`, saveWorld(app.doc), 'application/json'); toast('Projeto salvo na pasta de downloads.'); }); };
export function openFile(app: App, file: File): void {
  void file.text().then((t) => attempt(() => { app.open(loadWorld(t)); toast(`"${app.doc.name}" aberto.`); }));
}
/** Exports the previewed asset or the whole world. */
function subject(app: App): { doc: typeof app.doc; name: string } {
  if (app.mode !== 'asset' || !app.preview) return { doc: app.doc, name: fileName(app) };
  const { asset, params } = app.preview;
  return { name: asset, doc: { format: 'guigo-voxel-world', version: 1, name: asset, seed: 1, nodes: [{ id: asset, asset, params, position: [0, 0, 0] }], ...(app.doc.textures ? { textures: app.doc.textures } : {}) } };
}
export function exportAs(app: App, kind: 'glb' | 'ts' | 'data'): void {
  toast('Exportando...');
  setTimeout(() => attempt(() => {
    const { doc, name } = subject(app);
    if (kind === 'glb') download(`${name}.glb`, exportGLB(doc, { anchors: true }) as Uint8Array<ArrayBuffer>, 'model/gltf-binary');
    else if (kind === 'ts') download(`${name}.ts`, exportTypeScript(doc), 'text/typescript');
    else download(`${name}-dados.json`, JSON.stringify(sceneData(doc, { grid: true })), 'application/json');
    toast('Arquivo exportado para a pasta de downloads.');
  }), 40);
}
export async function photo(app: App): Promise<void> {
  const blob = await app.viewport.screenshot();
  if (blob) { download(`${app.preview?.asset ?? fileName(app)}.png`, blob, 'image/png'); toast('Foto salva.'); } else toast('Não consegui gerar a foto.', true);
}
