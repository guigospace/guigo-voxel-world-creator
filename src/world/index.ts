/** World generation: complete documents from JSON options and the vegetation composer. */
export { wilderness } from './wilderness.js';
export { backdropKey, backdropSteps, buildBackdrop, type BackdropData, type BackdropInstances } from './backdrop.js';
export { isWeather, normalizeWeather, WEATHER_KINDS, weatherLook, WEATHERS, type WeatherLook } from './weather.js';
export { generateWorld } from './generate.js';
export type { GenerateWorldOptions, PlaceInput, PlaceRequest } from './options.js';
