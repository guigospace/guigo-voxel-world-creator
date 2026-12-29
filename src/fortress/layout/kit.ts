import type { JsonValue } from '../../core/types.js';
import { GATE_CLEAR_WIDTH, GATEHOUSE_BACK, GATEHOUSE_FRONT, GATEHOUSE_WIDTH, LENGTH_STEP, OVERHANG, TOWER_RISE, TOWER_SHELL } from '../dims.js';
import { fortressStyle, type FortressStyleId } from '../styles.js';

export interface Piece { asset: string; params: Record<string, JsonValue> }
/** How a joint is met: the wall end must be at most `reach` metres from its centre. */
export interface Joint extends Piece { reach: number; /** Clear radius around the centre. */ radius: number; rotation: number }
/** The pieces a perimeter is made of. */
export interface WallKit {
  /** Lengths are multiples of this. */
  step: number;
  segment: number;
  minLength: number;
  /** Half thickness of the walls, everything included. */
  half: number;
  /** `turns`: degrees the outline turns at the start and end of the piece, 0 when it does not end at a corner. */
  wall(length: number, index: number, turns: [number, number]): Piece;
  /** Tower at a corner (towers along a wall stay open, so roofs mark the corners). `turn` = degrees between the two walls, 0 along a wall. */
  tower(turn: number, previousRotation: number, index: number): Joint;
  towerRadius: number;
  gate: Piece & { half: number; clear: number; front: number; back: number };
}
export interface StoneKitOptions {
  style: FortressStyleId; height: number; thickness: number; radius: number;
  /** Deck above the walkway in metres. */
  rise?: number; top?: string; gateWidth?: number; portcullis?: string; banners?: boolean;
}

/** wall-segment + wall-tower + gatehouse in one style. */
export function stoneKit(o: StoneKitOptions): WallKit {
  const style = fortressStyle(o.style), half = o.thickness / 2 + OVERHANG, deck = o.height + (o.rise ?? TOWER_RISE), gateHalf = (o.gateWidth ?? GATEHOUSE_WIDTH) / 2;
  const common = { style: o.style, height: o.height };
  return {
    step: LENGTH_STEP, segment: 10, minLength: LENGTH_STEP * 3, half, towerRadius: o.radius,
    wall: (length, index) => ({ asset: 'wall-segment', params: { ...common, length, thickness: o.thickness, ...(o.banners && index % 4 === 2 && length >= 6 ? { banner: true } : {}), seed: (index % 3) + 1 } }),
    tower(turn, previous, index) {
      const straight = Math.abs(turn) < 1, square = style.towerShape === 'square' && (straight || Math.abs(turn - 90) < 0.5);
      const shape = square ? 'square' : style.towerShape === 'square' ? 'octagon' : style.towerShape, d = 90 + Math.round(turn / 2);
      return {
        asset: 'wall-tower', radius: o.radius, rotation: square ? previous : previous + turn / 2,
        reach: square ? o.radius : Math.sqrt(Math.max(0.5, o.radius ** 2 - half ** 2)),
        params: {
          style: o.style, radius: o.radius, height: deck, walkway: o.height, shape, ...(o.top ? { top: o.top } : straight && style.towerTop === 'cone' ? { top: 'battlement' } : {}),
          doors: square && !straight ? [180, 270] : [d, 360 - d], groundDoor: turn < 100 && !(square && !straight), seed: (index % 2) + 1,
        },
      };
    },
    gate: {
      asset: 'gatehouse', params: { ...common, width: gateHalf * 2, ...(o.portcullis ? { portcullis: o.portcullis } : {}), ...(o.banners === false ? { banners: false } : {}), seed: 1 },
      half: gateHalf, clear: GATE_CLEAR_WIDTH, front: GATEHOUSE_FRONT, back: GATEHOUSE_BACK,
    },
  };
}
/** Room a tower needs for the ends of its walls (used in checks). */
export const SHELL = TOWER_SHELL;

/** palisade + posts + palisade-gate. */
export function woodKit(o: { height: number; walkway?: boolean; style?: FortressStyleId }): WallKit {
  const H = o.height;
  return {
    step: 0.2, segment: 6, minLength: 0.6, half: 0.6, towerRadius: 0.4,
    wall: (length, index, turns) => ({ asset: 'palisade', params: { length, height: H, walkway: (o.walkway ?? true) && length >= 2, ...(turns[0] || turns[1] ? { mitre: turns } : {}), seed: (index % 4) + 1 } }),
    tower: (turn, previous, index) => ({ asset: 'palisade-post', radius: 0.4, reach: 0.3, rotation: previous + turn / 2, params: { height: H + 0.7, seed: (index % 2) + 1 } }),
    gate: { asset: 'palisade-gate', params: { height: Math.max(4.4, H + 1), seed: 1 }, half: 3.4, clear: 4, front: 1.2, back: 1.2 },
  };
}
