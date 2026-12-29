import { defineTexture } from '../textures/registry.js';

/** Rock layers seen on cliffs, canyon walls and the cut edges of the world. */
const layer = (id: string, colors: string[], accent: string, description: string): void => {
  defineTexture({ id, pattern: 'blotches', colors, accent, options: { size: 5, accentChance: 0.03 }, tags: ['terrain', 'cliff', 'rock', 'strata'], description });
};
layer('strata_red', ['#A4532F', '#AE5C36', '#B7663E'], '#8E4527', 'Red canyon rock layer');
layer('strata_orange', ['#C27A45', '#CB854F', '#D28F5A'], '#A96638', 'Orange canyon rock layer');
layer('strata_cream', ['#D6B288', '#DDBB93', '#E3C49E'], '#BF9A70', 'Pale canyon rock layer');
layer('strata_brown', ['#7C4530', '#864D37', '#8F563E'], '#683826', 'Dark brown canyon rock layer');
layer('cliff_rock', ['#6F6E6C', '#7B7A77', '#878581'], '#62615F', 'Warm grey cliff rock');
layer('cliff_rock_light', ['#84827E', '#908E89', '#9B9993'], '#767470', 'Light grey cliff rock layer');
layer('cliff_rock_dark', ['#54545A', '#5E5E63', '#68686C'], '#48484E', 'Dark grey cliff rock layer');
layer('packed_snow', ['#C6D5E3', '#D1DEEA', '#DBE6F0'], '#B7C9DA', 'Compressed snow layer, slightly blue');
defineTexture({ id: 'jungle_grass', pattern: 'blotches', colors: ['#3A8433', '#459439', '#52A342'], accent: '#7BBE52', options: { size: 6, accentChance: 0.04 }, mapping: 'top', tags: ['terrain', 'grass', 'jungle', 'tropical'], description: 'Saturated tropical grass' });
defineTexture({ id: 'alpine_grass', pattern: 'blotches', colors: ['#6C8446', '#788F4D', '#839A56'], accent: '#9AA06A', options: { size: 5, accentChance: 0.05 }, mapping: 'top', tags: ['terrain', 'grass', 'mountain'], description: 'Sparse high-altitude grass' });
defineTexture({ id: 'wet_sand', pattern: 'blotches', colors: ['#B49C6C', '#BDA675', '#C6B07F'], options: { size: 8 }, mapping: 'top', tags: ['terrain', 'sand', 'beach', 'shore'], description: 'Dark damp sand at the waterline and seabed' });
defineTexture({ id: 'river_bed', pattern: 'blotches', colors: ['#6F6A58', '#7D7763', '#8A846F'], accent: '#A09A86', options: { size: 3, accentChance: 0.08 }, mapping: 'top', tags: ['terrain', 'river', 'gravel'], description: 'Pebbles and silt under running water' });
defineTexture({ id: 'volcanic_rock', pattern: 'blotches', colors: ['#3A3536', '#454041', '#4F494A'], accent: '#6A4238', options: { size: 4, accentChance: 0.04 }, tags: ['terrain', 'volcano', 'rock', 'basalt'], description: 'Dark cooled lava rock' });
