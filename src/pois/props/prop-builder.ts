import { BlueprintBuilder as Base } from '../../core/builder.js';
import type { VoxelOp } from '../../core/types.js';

const plain = (v: unknown): unknown => (typeof v === 'number' ? v + 0 : Array.isArray(v) ? v.map(plain) : v);

/** BlueprintBuilder that turns -0 (from rounding) into 0, so blueprints survive a JSON round trip unchanged. */
export class BlueprintBuilder extends Base {
  override op(op: VoxelOp): this {
    return super.op(Object.fromEntries(Object.entries(op).map(([k, v]) => [k, plain(v)])) as unknown as VoxelOp);
  }
}
