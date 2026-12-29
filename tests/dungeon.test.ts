import { compileGrid } from '../src/core/compile.js';
import { rotate2 } from '../src/core/math.js';
import { describe, expect, it } from 'vitest';
import { createCollisionWorld, createWorld, resolveScene, type JsonValue, type ResolvedScene, type TerrainSpec } from '../src/index.js';
import { createTerrain } from '../src/terrain/index.js';

const scene = (params: Record<string, JsonValue> = {}, terrain: Partial<TerrainSpec> = {}): ResolvedScene => {
  const doc = createWorld({ terrain: { preset: 'hills', seed: 5, size: [70, 70], voxelSize: 0.25, ...terrain } });
  doc.nodes.push({ id: 'd', asset: 'dungeon', params: { seed: 4, ...params }, position: [0, 0, 0], snap: true });
  return resolveScene(doc);
};
const SHELL = /^dungeon-(door|wall|pillar|floor|stairs|entrance)$/;

describe('buried dungeon', () => {
  it('keeps the ground over the rooms and opens only at the stairs', () => {
    let buried = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const r = scene({}, { seed }), t = createTerrain(r.terrain!.spec), rooms = r.models.filter((m) => /\/room-[^/]+\/floor$/.test(m.path)), stairs = r.models.find((m) => m.asset === 'dungeon-entrance')?.transform.position;
      // a river crosses this place: the rooms stay on the surface
      if (!stairs) continue;
      buried++;
      const level = stairs[1] + 5.5;
      expect(rooms.length).toBeGreaterThan(2); expect(r.warnings).toEqual([]);
      for (const { transform: { position: [x, y, z] } } of rooms) {
        expect(t.height(x, z), `seed ${seed}`).toBe(level); expect(y).toBe(level - 5.5);
        expect(t.floorBelow(x, y + 0.5, z)).toBe(y); expect(t.ceilingAbove(x, y + 0.5, z)).toBe(y + 4.5);
        // walking on the grass must not fall through
        expect(t.floorBelow(x, level - 0.2, z)).toBe(level); expect(t.ceilingAbove(x, level, z)).toBe(Infinity);
      }
      expect(t.height(stairs[0], stairs[2])).toBe(level - 5.5);
    }
    expect(buried).toBeGreaterThan(1);
  }, 30_000);
  it('can still be open to the sky', () => {
    const r = scene({ open: true }, { preset: 'flat' }), t = createTerrain(r.terrain!.spec), floor = r.models.find((m) => /\/room-[^/]+\/floor$/.test(m.path))!.transform.position;
    expect(t.height(floor[0], floor[2])).toBe(floor[1]); expect(r.models.some((m) => m.asset === 'dungeon-entrance')).toBe(false);
  });
  it('has no two pieces with a face on the same plane (they would flicker)', () => {
    for (const params of [{ danger: 1 }, { style: 'crypt', seed: 9 }, { style: 'royal', seed: 12 }] as Record<string, JsonValue>[]) {
      const cells = new Map<string, { asset: string; color: string }[]>(), at = (x: number, y: number, z: number): string => `${x},${y},${z}`;
      for (const m of scene(params, { preset: 'flat' }).models) {
        if (!SHELL.test(m.asset!)) continue;
        const { position: [px, py, pz], rotation } = m.transform, g = compileGrid(m.blueprint(), { seed: m.seed });
        g.each((x, y, z, c) => {
          const [wx, wz] = rotate2((x + 0.5) * 0.1, (z + 0.5) * 0.1, rotation), k = at(Math.floor((wx + px) * 10 + 1e-3), Math.round(y + py * 10), Math.floor((wz + pz) * 10 + 1e-3)), l = cells.get(k);
          if (l) l.push({ asset: m.asset!, color: String(c) }); else cells.set(k, [{ asset: m.asset!, color: String(c) }]);
        });
      }
      const bad = new Map<string, number>();
      for (const [k, l] of cells) {
        if (l.length < 2 || l.every((o) => o.color === l[0]!.color)) continue;
        const [x, y, z] = k.split(',').map(Number) as [number, number, number];
        for (const [a, b, c, side] of [[1, 0, 0, 'x'], [-1, 0, 0, 'x'], [0, 1, 0, 'top'], [0, 0, 1, 'z'], [0, 0, -1, 'z']] as const) if (!cells.has(at(x + a, y + b, z + c))) { const id = `${[...new Set(l.map((o) => o.asset))].sort().join(' + ')} ${side} y${y - Math.floor(-35)}`; bad.set(id, (bad.get(id) ?? 0) + 1); }
      }
      expect([...bad].slice(0, 30)).toEqual([]);
    }
  }, 60_000);
  it('gives every piece of furniture room under the ceiling', () => {
    for (const seed of [1, 2, 3, 4]) for (const m of scene({ seed }, { preset: 'flat' }).models) {
      if (!m.path.includes('/room-') || m.asset === 'dungeon-pillar') continue;
      const bp = m.blueprint(); let top = 0;
      compileGrid(bp, { seed: m.seed }).each((_x, y) => { top = Math.max(top, y + 1); });
      expect(m.transform.position[1] + top * bp.voxelSize, m.path).toBeLessThan(-1.2);
    }
  }, 60_000);
  it('goes down the spiral in small steps, with room for the head', () => {
    const r = scene({}, { preset: 'flat' }), solids = createCollisionWorld(r.models), { position: [cx, , cz] } = r.models.find((m) => m.asset === 'dungeon-entrance')!.transform;
    let y = 0;
    for (let turn = 0; turn <= 540; turn += 3) {
      const a = (turn * Math.PI) / 180, x = cx + Math.sin(a) * 0.95, z = cz + Math.cos(a) * 0.95, next = solids.support(x, z, 0.1, y + 0.45);
      expect(Math.abs(next - y), `turn ${turn}`).toBeLessThan(0.45); y = next;
      expect(solids.isFree(x, z, 0.26, y + 0.45, y + 1.75), `turn ${turn}`).toBe(true);
    }
    expect(y).toBeCloseTo(-5.4, 5);
  });
  it('lets a crouched person under the grille, but not a standing one', () => {
    const r = scene({}, { preset: 'flat' }), solids = createCollisionWorld(r.models), door = r.models.find((m) => m.asset === 'dungeon-door' && m.key.includes('portcullis'))!.transform.position, [x, y, z] = [door[0], door[1] + 0.2, door[2]];
    expect(solids.isFree(x, z, 0.26, y + 0.45, y + 1.25)).toBe(true); expect(solids.isFree(x, z, 0.26, y + 0.45, y + 1.44)).toBe(false);
  });
});
