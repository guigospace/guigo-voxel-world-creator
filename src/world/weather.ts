import type { WeatherKind, WeatherSpec } from '../core/types.js';

/** What a weather does, as plain numbers, so one can turn slowly into another. */
export interface WeatherLook {
  /** Share of the sky covered by clouds, 0 to 1. */
  clouds: number;
  /** How dark the clouds are, 0 to 1. */
  gloom: number;
  /** Direct light and light of the sky, 1 = normal. */
  sun: number; ambient: number;
  /** Fog: metres where it begins and where nothing is seen any more. */
  fogNear: number; fogFar: number;
  /** Share of the colour of the sky replaced by grey (`haze`) or by sand (`dust`). */
  haze: number; dust: number;
  /** 1 = breeze. */
  wind: number;
  /** Things in the air, 0 to 1. */
  rain: number; snow: number; sand: number;
  /** Flashes per minute. */
  lightning: number;
  /** What stays on the ground, 0 to 1. */
  cover: number; wet: number; drift: number;
}
const NORMAL: WeatherLook = { clouds: 0.34, gloom: 0, sun: 1, ambient: 1, fogNear: 70, fogFar: 400, haze: 0, dust: 0, wind: 1, rain: 0, snow: 0, sand: 0, lightning: 0, cover: 0, wet: 0, drift: 0 };

export const WEATHERS: Readonly<Record<WeatherKind, WeatherLook & { name: string; description: string }>> = {
  normal: { ...NORMAL, name: 'Normal', description: 'Blue sky with some clouds' },
  sunny: { ...NORMAL, name: 'Strong sun', description: 'Hardly a cloud, hard warm light and clear air', clouds: 0.08, sun: 1.38, ambient: 1.06, fogNear: 110, fogFar: 480, wind: 0.5 },
  cloudy: { ...NORMAL, name: 'Cloudy', description: 'Closed grey sky and soft light', clouds: 0.86, gloom: 0.35, sun: 0.35, ambient: 0.9, fogNear: 50, fogFar: 330, haze: 0.7, wind: 1.4 },
  rain: { ...NORMAL, name: 'Rain', description: 'Steady rain, wet and darker ground', clouds: 0.94, gloom: 0.6, sun: 0.18, ambient: 0.74, fogNear: 25, fogFar: 220, haze: 0.9, wind: 1.9, rain: 0.6, wet: 1 },
  storm: { ...NORMAL, name: 'Storm', description: 'Heavy slanted rain, strong wind and lightning', clouds: 1, gloom: 0.95, sun: 0.06, ambient: 0.5, fogNear: 12, fogFar: 160, haze: 1, wind: 4, rain: 1, lightning: 11, wet: 1 },
  snow: { ...NORMAL, name: 'Snow', description: 'Falling snow that covers roofs and ground', clouds: 0.9, gloom: 0.1, sun: 0.35, ambient: 0.95, fogNear: 18, fogFar: 170, haze: 0.85, wind: 0.8, snow: 1, cover: 1 },
  sandstorm: { ...NORMAL, name: 'Sandstorm', description: 'Sand carried by the wind, yellow air and short sight', clouds: 0.5, gloom: 0.2, sun: 0.4, ambient: 0.8, fogNear: 4, fogFar: 75, haze: 0.2, dust: 1, wind: 3.6, sand: 1, drift: 0.75 },
};
export const WEATHER_KINDS = Object.keys(WEATHERS) as WeatherKind[];
export const isWeather = (v: unknown): v is WeatherKind => typeof v === 'string' && v in WEATHERS;

/** Look of a weather. Below 1, `intensity` brings it closer to the normal one. */
export function weatherLook(kind: WeatherKind, intensity = 1): WeatherLook {
  const w = WEATHERS[kind], k = Math.min(1, Math.max(0, intensity)), out = { ...NORMAL };
  for (const key of Object.keys(NORMAL) as (keyof WeatherLook)[]) out[key] = NORMAL[key] + (w[key] - NORMAL[key]) * k;
  return out;
}
/** Fills the defaults and rejects what does not exist. */
export function normalizeWeather(spec: WeatherSpec = {}): Required<WeatherSpec> {
  const kind = spec.kind ?? 'normal', number = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  if (!isWeather(kind)) throw new Error(`Unknown weather "${String(kind)}". Available: ${WEATHER_KINDS.join(', ')}`);
  return { kind, intensity: Math.min(1, Math.max(0, number(spec.intensity, 1))), hour: ((number(spec.hour, 10) % 24) + 24) % 24, dayLength: Math.max(0, number(spec.dayLength, 0)) };
}
