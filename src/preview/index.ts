import { writeFileSync } from 'node:fs';
import type { BufferGeometry } from 'three';
import { compileGrid } from '../core/compile.js';
import { rotate2 } from '../core/math.js';
import { createWorld } from '../scene/editor.js';
import { resolveScene } from '../scene/resolve.js';
import { buildTerrainMeshes } from '../terrain/index.js';
import { isTerrain } from '../terrain/sampler.js';
import { buildBackdrop } from '../world/backdrop.js';
import type { Blueprint, JsonValue, Vec3, WorldDocument } from '../core/types.js';
import { encodePng } from './png.js';
import { rasterize, viewBasis, type RasterItem } from './raster.js';

export { encodePng } from './png.js';
export { rasterize, type Camera, type RasterItem, type RasterOptions } from './raster.js';

export interface PreviewOptions {
  width?: number; height?: number;
  /** Degrees; 0 = straight at the front (+Z), default 35. */
  azimuth?: number;
  /** Degrees above the horizon, default 32. Use 90 for a plan view. */
  elevation?: number;
  /** Point to look at and visible height in metres; by default everything fits. */
  target?: Vec3; span?: number;
  /** Hides everything above this height in metres (to look inside buildings). */
  cutY?: number;
  shadows?: boolean;
  /** Draws the country around the map too, when the document has one (default false). The framing stays on the map. */
  backdrop?: boolean;
}
export interface PreviewResult { png: Buffer; width: number; height: number; models: number; geometries: number; triangles: number; bounds: { min: Vec3; max: Vec3 }; warnings: string[] }

/** Renders a document to PNG without a GPU. */
export function previewWorld(doc: WorldDocument, options: PreviewOptions = {}): PreviewResult {
  const scene = resolveScene(doc, { stage: true }), W = options.width ?? 960, H = options.height ?? 720, warnings = [...scene.warnings];
  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity], cache = new Map<string, BufferGeometry | null>(), items: RasterItem[] = [];
  const grow = (g: BufferGeometry, t: RasterItem['transform']): void => {
    const b = g.boundingBox; if (!b || b.isEmpty()) return;
    for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) {
      const [rx, rz] = rotate2(x * t.scale, z * t.scale, t.rotation);
      min[0] = Math.min(min[0], rx + t.position[0]); max[0] = Math.max(max[0], rx + t.position[0]);
      min[2] = Math.min(min[2], rz + t.position[2]); max[2] = Math.max(max[2], rz + t.position[2]);
    }
    min[1] = Math.min(min[1], b.min.y * t.scale + t.position[1]); max[1] = Math.max(max[1], b.max.y * t.scale + t.position[1]);
  };
  const still = { position: [0, 0, 0] as Vec3, rotation: 0, scale: 1 };
  if (scene.terrain) for (const m of buildTerrainMeshes(scene.terrain)) {
    m.geometry.computeBoundingBox();
    const t = { ...still, position: m.position };
    items.push({ geometry: m.geometry, transform: t, ...(m.kind === 'water' ? { alpha: 0.65 } : {}) }); grow(m.geometry, t);
  }
  if (options.backdrop && doc.backdrop && scene.terrain && isTerrain(scene.terrain)) {
    const data = buildBackdrop(scene.terrain, doc.backdrop);
    for (const geometry of data.land) items.push({ geometry, transform: still });
    for (const geometry of data.water) items.push({ geometry, transform: still, alpha: 0.65 });
    for (const { geometry, items: list } of data.instances) for (const { position, rotation, scale } of list) items.push({ geometry, transform: { position, rotation, scale } });
  }
  // models smaller than a pixel per voxel use a reduced version
  const panes = new Map<string, BufferGeometry>();
  const roughSpan = options.span ?? (Number.isFinite(max[0]) ? Math.max(max[0] - min[0], max[2] - min[2]) : 10), perPixel = roughSpan / H;
  for (const m of scene.models) {
    let g = cache.get(m.key);
    if (g === undefined) {
      try {
        const bp = m.blueprint(), f = [4, 2].find((k) => bp.voxelSize * k <= perPixel) ?? 1;
        const full = compileGrid(bp, { seed: m.seed, edits: m.edits }), see = f === 1 && full.hasGlass;
        g = (f > 1 ? full.reduce(f) : full).geometry(bp.voxelSize * f, see ? { glass: 'skip' } : {});
        if (see) panes.set(m.key, full.geometry(bp.voxelSize, { glass: 'only' }));
      } catch (e) { warnings.push(`${m.path}: ${(e as Error).message}`); g = null; }
      cache.set(m.key, g);
    }
    const glass = panes.get(m.key);
    if (glass) items.push({ geometry: glass, transform: m.transform, alpha: 0.4 });
    if (g) { items.push({ geometry: g, transform: m.transform }); grow(g, m.transform); }
  }
  if (!Number.isFinite(min[0])) { min.fill(-1); max.fill(1); }
  const az = options.azimuth ?? 35, el = options.elevation ?? 32, V = viewBasis(az, el), top = Math.min(max[1], options.cutY ?? Infinity);
  const target = options.target ?? [(min[0] + max[0]) / 2, (min[1] + top) / 2, (min[2] + max[2]) / 2];
  let hw = 0, hh = 0;
  for (const x of [min[0], max[0]]) for (const y of [min[1], top]) for (const z of [min[2], max[2]]) {
    const d: Vec3 = [x - target[0], y - target[1], z - target[2]];
    hw = Math.max(hw, Math.abs(d[0] * V.right[0] + d[1] * V.right[1] + d[2] * V.right[2])); hh = Math.max(hh, Math.abs(d[0] * V.up[0] + d[1] * V.up[1] + d[2] * V.up[2]));
  }
  const span = options.span ?? Math.max(hh * 2, (hw * 2 * H) / W, 0.2) * 1.06;
  const rgb = rasterize(items, { width: W, height: H, camera: { azimuth: az, elevation: el, target, span }, ...(options.cutY === undefined ? {} : { cutY: options.cutY }), ...(options.shadows === undefined ? {} : { shadows: options.shadows }) });
  const triangles = items.reduce((s, i) => s + (i.geometry.getIndex()?.count ?? 0) / 3, 0);
  return { png: encodePng(W, H, rgb), width: W, height: H, models: scene.models.length, geometries: cache.size, triangles, bounds: { min, max }, warnings: [...new Set(warnings)] };
}
/** Renders one generator. */
export function previewAsset(asset: string, params: Record<string, JsonValue> = {}, options: PreviewOptions = {}): PreviewResult {
  const doc = createWorld({ name: asset });
  doc.nodes.push({ id: 'subject', asset, params, position: [0, 0, 0], snap: true });
  return previewWorld(doc, options);
}
export function previewBlueprint(blueprint: Blueprint, options: PreviewOptions = {}): PreviewResult {
  const doc = createWorld({ name: 'blueprint' });
  doc.blueprints = { subject: blueprint };
  doc.nodes.push({ id: 'subject', blueprint: 'subject', position: [0, 0, 0] });
  return previewWorld(doc, options);
}
/** Contact sheet: many variations side by side on one stage. `gap` in metres. */
export function previewSheet(entries: { asset: string; params?: Record<string, JsonValue> }[], options: PreviewOptions & { columns?: number; gap?: number; footprints?: (asset: string, params?: Record<string, JsonValue>) => { width: number; depth: number } | null } = {}): PreviewResult {
  const doc = createWorld({ name: 'sheet' }), columns = options.columns ?? Math.ceil(Math.sqrt(entries.length)), gap = options.gap ?? 1;
  const sizes = entries.map((e) => options.footprints?.(e.asset, e.params) ?? { width: 4, depth: 4 });
  const w = Math.max(...sizes.map((s) => s.width)) + gap, d = Math.max(...sizes.map((s) => s.depth)) + gap, rows = Math.ceil(entries.length / columns);
  entries.forEach((e, i) => doc.nodes.push({ id: `item-${i + 1}`, asset: e.asset, params: e.params ?? {}, snap: true, position: [((i % columns) - (columns - 1) / 2) * w, 0, (Math.floor(i / columns) - (rows - 1) / 2) * d] }));
  return previewWorld(doc, options);
}
export const savePreview = (file: string, result: PreviewResult): void => writeFileSync(file, result.png);
