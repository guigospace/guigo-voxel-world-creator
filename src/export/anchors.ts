import { applyTransform } from '../core/math.js';
import type { Blueprint, Vec3 } from '../core/types.js';
import type { ResolvedModel } from '../scene/index.js';

/** Anchor of a model in metres. `facing` in degrees, 0 = +Z. */
export interface AnchorPoint { name: string; kind: string; position: Vec3; facing: number; /** Colour of a light, when it is not fire. */ color?: string }

/** Anchors relative to the pivot of the model. */
export const localAnchors = (blueprint: Blueprint): AnchorPoint[] => (blueprint.anchors ?? []).map((a) => ({ ...(a.color === undefined ? {} : { color: a.color }),
  name: a.name, kind: a.kind, facing: a.facing ?? 0, position: a.position.map((v) => v * blueprint.voxelSize) as Vec3,
}));
/** Anchors in world space. */
export const worldAnchors = (model: ResolvedModel, blueprint: Blueprint): AnchorPoint[] => localAnchors(blueprint).map((a) => ({
  ...a, position: applyTransform(model.transform, a.position), facing: (((a.facing + model.transform.rotation) % 360) + 360) % 360,
}));
