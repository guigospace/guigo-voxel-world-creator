/** Left tab: texture laboratory (from a pattern or an uploaded image) and library. */
import { defineTexture, getPattern, getTexture, hasTexture, listPatterns, textureFromImage, textureSwatches, type JsonValue, type TextureDefinition } from '../../src/index.js';
import type { App } from './app.js';
import { ask, attempt, button, el, fill, toast } from './dom.js';
import { paramName } from './labels.js';
import { checkbox, jsonField, selectField, slider } from './param-form.js';
import { drawTexture, textureGrid } from './textures-ui.js';

const DRAFT = 'lab_draft';
const PATTERNS: Record<string, string> = { solid: 'Liso', speckle: 'Granulado', blotches: 'Manchas', bricks: 'Tijolos', planks: 'Tábuas', boards: 'Tábuas verticais', shingles: 'Telhas', cobble: 'Pedras', tiles: 'Ladrilhos', stripes: 'Listras', fibers: 'Fibras', veins: 'Veios', image: 'Imagem', herringbone: 'Espinha de peixe', parquet: 'Parquê', basket: 'Trançado', hexagons: 'Hexágonos', ashlar: 'Cantaria', mosaic: 'Mosaico', wallpaper: 'Papel de parede', carved: 'Entalhe', scales: 'Escamas', lattice: 'Treliça', plaid: 'Xadrez escocês', plates: 'Chapas', logs: 'Troncos', gradient: 'Degradê', strata: 'Camadas de rocha', ripples: 'Ondas', cracked: 'Rachado', composite: 'Camadas', weathering: 'Envelhecido' };

export function texturePanel(app: App): HTMLElement {
  let draft: TextureDefinition = { id: 'minha_textura', pattern: 'bricks', colors: ['#9A4B38', '#A65541', '#B0604A'], accent: '#C2B5A2', options: { width: 5, height: 2 } };
  let source: ImageData | null = null, sourceName = '', colors = 16, size = 32;
  const canvas = el('canvas', { className: 'lab-preview' }), controls = el('div', { className: 'stack' }), grid = textureGrid((id) => { draft = structuredClone(getTexture(id)); source = null; if (!draft.id.startsWith('minha_')) draft.id = `minha_${draft.id}`; build(); root.parentElement?.scrollTo({ top: 0, behavior: 'smooth' }); });
  const id = el('input', { type: 'text', value: draft.id, oninput: () => { draft.id = id.value.trim(); } });
  id.setAttribute('aria-label', 'Nome da textura');
  /** Registers the draft under a private id to preview it. */
  const preview = (): void => { try { defineTexture({ ...draft, id: DRAFT }, { replace: true }); drawTexture(canvas, DRAFT, 64, 40); } catch (e) { toast((e as Error).message, true); } };
  const fromImage = (): void => { if (!source) return; attempt(() => { draft = { ...textureFromImage(DRAFT, source!, { colors, size, ...(draft.mapping ? { mapping: draft.mapping } : {}), description: `Imagem ${sourceName}` }), id: draft.id, ...(draft.glow ? { glow: true } : {}) }; }); preview(); };
  const colorInput = (value: string, set: (v: string) => void, title: string): HTMLInputElement => { const c = el('input', { type: 'color', value: value.toLowerCase(), title, oninput: () => { set(c.value.toUpperCase()); preview(); } }); c.setAttribute('aria-label', title); return c; };
  const build = (): void => {
    id.value = draft.id;
    if (source) {
      controls.replaceChildren(el('p', { className: 'muted small' }, `Imagem: ${sourceName}`), slider('Tamanho (voxels)', size, { min: 4, max: 96, step: 1, onChange: (v) => { size = v; fromImage(); } }), slider('Cores', colors, { min: 2, max: 48, step: 1, onChange: (v) => { colors = v; fromImage(); } }), common());
      fromImage(); return;
    }
    const p = getPattern(draft.pattern), options = draft.options ?? {};
    fill(controls,
      selectField('Padrão', draft.pattern, listPatterns().filter((q) => q.id !== 'image' || draft.pattern === 'image').map((q) => [q.id, PATTERNS[q.id] ?? q.id]), (v) => { draft = { ...draft, pattern: v, options: v === 'composite' ? { base: 'stone_bricks', layers: [{ texture: 'moss', mask: 'patches', amount: 0.4, size: 6 }] } : v === 'weathering' ? { base: 'stone_bricks' } : {} }; build(); }, p.description),
      draft.pattern === 'image' || draft.pattern === 'composite' ? null : el('div', { className: 'field' }, el('div', { className: 'name' }, 'Cores'), el('div', { className: 'colors' }, ...draft.colors.map((c, i) => colorInput(c, (v) => { draft.colors[i] = v; }, `Cor ${i + 1}`)),
        button('', () => { draft.colors.push(draft.colors.at(-1)!); build(); }, { icon: 'plus', title: 'Adicionar cor' }), draft.colors.length > 1 ? button('', () => { draft.colors.pop(); build(); }, { icon: 'trash', title: 'Remover a última cor' }) : null)),
      draft.pattern === 'image' || draft.pattern === 'composite' ? null : el('div', { className: 'row' }, colorInput(draft.accent ?? '#404040', (v) => { draft.accent = v; }, 'Cor de detalhe'), el('span', { className: 'muted small' }, 'Detalhe: juntas, veios, frestas')),
      draft.pattern === 'image' ? null : optionFields(p.options, options), common());
    preview();
  };
  const optionFields = (doc: Record<string, string>, options: Record<string, JsonValue>): HTMLElement => el('div', { className: 'stack' }, ...Object.entries(doc).map(([k, help]) => {
    const set = (v: JsonValue): void => { draft.options = { ...draft.options, [k]: v }; preview(); }, choices = [...help.matchAll(/"([^"]+)"/g)].map((m) => m[1]!), number = /\(([\d.]+)\)\s*$/.exec(help);
    const now = options[k];
    if (choices.length > 1) return selectField(paramName(k), String(now ?? choices.at(-1)), [...new Set(choices)], set, help);
    if (number || typeof now === 'number') { const d = Number(number?.[1] ?? now), unit = /0\.\.1/.test(help); return slider(paramName(k), typeof now === 'number' ? now : d, { min: 0, max: unit ? 1 : Math.max(12, d * 3), step: unit || d < 1 ? 0.01 : 1, title: help, onChange: set }); }
    return jsonField(paramName(k), now ?? null, set, help);
  }));
  const common = (): HTMLElement => el('div', { className: 'stack' }, selectField('Aplicação', draft.mapping ?? 'wall', [['wall', 'Parede'], ['top', 'Chão'], ['topRotated', 'Chão girado']], (v) => { draft.mapping = v as 'wall' | 'top' | 'topRotated'; preview(); }), checkbox('Brilha no escuro', draft.glow ?? false, (v) => { if (v) draft.glow = true; else delete draft.glow; preview(); }));
  const upload = async (file: File): Promise<void> => {
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 512 / Math.max(bmp.width, bmp.height)), c = el('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) }), ctx = c.getContext('2d')!;
      ctx.drawImage(bmp, 0, 0, c.width, c.height); source = ctx.getImageData(0, 0, c.width, c.height); sourceName = file.name;
      const name = file.name.replace(/\.\w+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      draft = { ...draft, id: `minha_${name || 'imagem'}` }; build();
    } catch { toast('Não consegui abrir essa imagem. Use PNG, JPG ou WebP.', true); }
  };
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { if (file.files?.[0]) void upload(file.files[0]); file.value = ''; } });
  const save = (): void => {
    const def = structuredClone(draft), custom = app.doc.textures?.some((t) => t.id === def.id);
    if (hasTexture(def.id) && !custom) { toast(`"${def.id}" já existe na biblioteca. Escolha outro nome.`, true); return; }
    let ok = false; app.edit((e) => { e.setTexture(def); ok = true; });
    if (ok) { toast(`Textura "${def.id}" salva no projeto.`); app.emit('textures'); }
  };
  const root = el('div', { className: 'stack' }, el('h2', {}, 'Criar textura'), canvas, el('div', { className: 'row' }, id, button('Salvar', save, { className: 'primary' })), file,
    el('div', { className: 'row wrap' }, button('Usar imagem...', () => file.click(), { icon: 'open' }), button('Usar padrão', () => { source = null; if (draft.pattern === 'image') draft = { ...draft, pattern: 'bricks', options: {}, colors: draft.colors.slice(0, 4) }; build(); })),
    controls, el('hr'), el('h2', {}, 'Biblioteca'), el('p', { className: 'muted small' }, 'Clique em uma textura para criar uma versão sua.'), button('Ver todas em blocos 3D', () => { const go = (): void => app.open(textureSwatches()); if (app.doc.nodes.length) ask('Abrir as amostras?', 'As amostras abrem em um projeto novo. Salve o atual antes, se precisar.', 'Abrir', go); else go(); }, { icon: 'cube' }), grid.root);
  app.on('textures', () => grid.refresh());
  root.addEventListener('panel-shown', () => build(), { once: true });
  return root;
}
