import type { BuildContext, TextureRef } from '../../core/types.js';
import { BuildingKit, type Condition } from '../kit/building.js';
import { textureOverrides } from '../kit/define.js';
import { makeStyle, type Style, type StyleId } from '../kit/style.js';

export interface CommonParams { style: StyleId; condition: Condition; lit: number; wallTexture?: TextureRef; roofTexture?: TextureRef }
/** Kit with the style of the params. `overrides` lose against textures chosen by the user. */
export function startKit(name: string, ctx: BuildContext, p: CommonParams, overrides: Partial<Style> = {}): BuildingKit {
  const style = makeStyle(p.style, ctx.rng, { ...overrides, ...textureOverrides({ wall: p.wallTexture, roof: p.roofTexture }) });
  return new BuildingKit({ name, rng: ctx.rng, style, condition: p.condition, lit: p.lit });
}
