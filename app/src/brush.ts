/** Terrain brush: a stroke is collected while dragging and becomes terrain edits when the button is released. */
import * as THREE from 'three';
import type { TerrainEdit, TextureRef, Vec2 } from '../../src/index.js';
import type { PickResult } from '../../src/render/index.js';
import type { App } from './app.js';

export type BrushTool = 'raise' | 'lower' | 'flatten' | 'paint' | 'path' | 'river';
export class Brush {
  tool: BrushTool | null = null;
  radius = 5; strength = 1.5; texture: TextureRef = 'dirt_path';
  private points: Vec2[] = [];
  private level = 0;
  private readonly ring: THREE.LineLoop;
  private readonly trail = new THREE.Group();
  constructor(private readonly app: App) {
    const pts = Array.from({ length: 64 }, (_, i) => new THREE.Vector3(Math.sin((i / 32) * Math.PI), 0, Math.cos((i / 32) * Math.PI)));
    this.ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false }));
    this.ring.renderOrder = 6; this.ring.visible = false;
  }
  setTool(t: BrushTool | null): void {
    this.tool = t; const o = this.app.viewport.overlay;
    o.clear(); this.ring.visible = false;
    if (t) { o.add(this.ring, this.trail); this.app.showWorld(); this.app.select(null); this.app.setStamp(null); }
    this.app.viewport.canvas.style.cursor = t ? 'crosshair' : '';
    this.app.emit('tool');
  }
  start(hit: PickResult | null): boolean {
    if (!this.tool || !hit || !this.app.doc.terrain) return false;
    this.points = []; this.level = this.app.viewport.view.heightAt(hit.point.x, hit.point.z);
    this.add(hit.point);
    return true;
  }
  move(hit: PickResult | null, drawing: boolean): void {
    if (!this.tool) return;
    this.ring.visible = !!hit;
    if (!hit) return;
    this.ring.position.copy(hit.point).setY(hit.point.y + 0.1); this.ring.scale.setScalar(this.radius);
    const last = this.points.at(-1);
    if (drawing && last && Math.hypot(hit.point.x - last[0], hit.point.z - last[1]) >= Math.max(0.5, this.radius * 0.55)) this.add(hit.point);
  }
  end(): void {
    const edits = this.edits();
    this.points = []; for (const c of this.trail.children) (c as THREE.Mesh).geometry.dispose(); this.trail.clear();
    if (edits.length) this.app.edit((e) => e.editTerrain(...edits));
  }
  private add(p: THREE.Vector3): void {
    this.points.push([Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100]);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(this.radius, 28), new THREE.MeshBasicMaterial({ color: this.tool === 'lower' || this.tool === 'river' ? 0x4aa3ff : this.tool === 'raise' ? 0xffd166 : 0xffffff, transparent: true, opacity: 0.16, depthTest: false }));
    dot.rotation.x = -Math.PI / 2; dot.position.copy(p).setY(p.y + 0.15); this.trail.add(dot);
  }
  private edits(): TerrainEdit[] {
    const r = this.radius, pts = this.points, circle = ([x, z]: Vec2, radius: number) => ({ shape: 'circle' as const, x, z, radius });
    if (!pts.length) return [];
    switch (this.tool) {
      // overlapping stamps: each one adds a share, so a stroke is as strong as a click
      case 'raise': case 'lower': { const k = Math.round((this.tool === 'raise' ? 1 : -1) * this.strength * (pts.length > 1 ? 0.6 : 1) * 100) / 100; return pts.map((p) => ({ type: 'raise', area: circle(p, r * 0.3), amount: k, falloff: r * 0.7 })); }
      case 'flatten': return pts.map((p) => ({ type: 'flatten', area: circle(p, r * 0.75), height: this.level, falloff: r * 0.4 }));
      case 'paint': return pts.length > 1 ? [{ type: 'path', points: pts, width: r * 2, texture: this.texture, smooth: false }] : [{ type: 'paint', area: circle(pts[0]!, r), texture: this.texture, falloff: 1 }];
      case 'path': return pts.length > 1 ? [{ type: 'path', points: pts, width: r * 2, texture: this.texture }] : [];
      case 'river': return pts.length > 1 ? [{ type: 'river', points: pts, width: r * 2, depth: Math.max(1, this.strength) }] : [];
      default: return [];
    }
  }
}
