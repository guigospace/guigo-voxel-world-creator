import type { JsonValue, ParamSchema, ParamSpec, ParamValues } from './types.js';

const TEXTURE_HINT = 'texture id, "#RRGGBB" or { id, tint, shade, scale, mapping }';

function coerce(key: string, spec: ParamSpec, value: unknown, warnings: string[]): unknown {
  const bad = (why: string): unknown => { warnings.push(`param "${key}": ${why}; using ${JSON.stringify(spec.default)}`); return spec.default; };
  switch (spec.type) {
    case 'number': case 'int': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return bad(`expected a number, got ${JSON.stringify(value)}`);
      const rounded = spec.type === 'int' ? Math.round(value) : value;
      const limited = Math.min(spec.max, Math.max(spec.min, rounded));
      if (limited !== value) warnings.push(`param "${key}": ${value} adjusted to ${limited} (allowed ${spec.min}..${spec.max}${spec.type === 'int' ? ', integer' : ''})`);
      return limited;
    }
    case 'boolean': return typeof value === 'boolean' ? value : bad(`expected true or false, got ${JSON.stringify(value)}`);
    case 'enum': return spec.options.includes(value as string) ? value : bad(`"${String(value)}" is not one of ${spec.options.join(', ')}`);
    case 'string': return typeof value === 'string' ? value : bad('expected text');
    case 'texture': {
      const ok = typeof value === 'string' || (typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'string');
      return ok ? value : bad(`expected ${TEXTURE_HINT}`);
    }
    case 'json': return value;
  }
}

/** Fills defaults, clamps ranges and reports what was adjusted. Unknown keys are ignored with a warning. */
export function resolveParams<P extends ParamSchema>(schema: P, input: Record<string, JsonValue> = {}): { values: ParamValues<P>; warnings: string[] } {
  const warnings: string[] = [], values: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(schema))
    values[key] = input[key] === undefined ? structuredClone(spec.default) : coerce(key, spec, input[key], warnings);
  for (const key of Object.keys(input))
    if (key !== 'seed' && key !== 'preset' && !(key in schema)) warnings.push(`unknown param "${key}" ignored (available: ${['seed', 'preset', ...Object.keys(schema)].join(', ')})`);
  return { values: values as ParamValues<P>, warnings };
}
