import type { JsonValue } from '../../core/types.js';
import { defineTexture } from '../../textures/registry.js';

/** Calcified bone, chitin, resin and the light of the rift. */
const t = (id: string, pattern: string, colors: string[], accent?: string, options?: Record<string, JsonValue>, glow = false, floor = false): void => {
  defineTexture({ id, pattern, colors, ...(accent ? { accent } : {}), ...(options ? { options } : {}), ...(glow ? { glow } : {}), ...(floor ? { mapping: 'top' as const } : {}), tags: ['rift', 'organic', ...id.split('_')] });
};
t('abyss_rock', 'blotches', ['#3F3E40', '#4A494A', '#555251'], '#615D59', { size: 7, accentChance: 0.01 });
t('abyss_floor', 'cobble', ['#6E6558', '#786E60', '#82786A', '#746A5C'], '#575046', { size: 7, joint: 0.1 }, false, true);
t('calcified_bone', 'blotches', ['#A3967B', '#B1A489', '#BFB297'], '#8A7D65', { size: 8, accentChance: 0.012 });
t('dome_shell', 'veins', ['#9E947F', '#ABA18B', '#B8AE98'], '#5E5548', { size: 13, width: 0.028 });
t('old_bone', 'blotches', ['#8A7C65', '#978971', '#A3957C'], '#73674F', { size: 6, accentChance: 0.015 });
t('chitin', 'blotches', ['#4E3D34', '#5A473C', '#675245'], '#7A6150', { size: 6, accentChance: 0.012 });
t('iris_blade', 'blotches', ['#4A4741', '#56524B', '#625E56'], undefined, { size: 9 });
t('amber_resin', 'blotches', ['#6E4212', '#83531A', '#9A6620'], '#C48A35', { size: 5, accentChance: 0.03 });
t('petrified_skin', 'veins', ['#5F5D58', '#6B6963', '#77746D'], '#45433F', { size: 6, width: 0.045 });
t('dead_root', 'blotches', ['#3C2D24', '#48372C', '#544135'], undefined, { size: 5 });
t('rift_violet', 'blotches', ['#8B4DF0', '#A56BFA', '#C08DFF'], '#E6D0FF', { size: 4, accentChance: 0.05 }, true);
t('rift_blue', 'blotches', ['#3F7DF5', '#5E9BFF', '#8ABBFF'], '#D5E6FF', { size: 4, accentChance: 0.05 }, true);
t('rift_cyan', 'blotches', ['#1FB7C4', '#38D3D8', '#66EAE6'], '#CFFFFA', { size: 4, accentChance: 0.05 }, true);
t('rift_amber', 'blotches', ['#F08A2C', '#FFA847', '#FFC474'], '#FFE9C2', { size: 4, accentChance: 0.05 }, true);
t('rift_core', 'blotches', ['#F3E4FF', '#FFF2F8', '#FFF6DE'], undefined, { size: 4 }, true);
defineTexture({ id: 'abyss_water', pattern: 'solid', colors: ['#1E4A52'], glass: true, tags: ['rift', 'water'], description: 'Still dark water' });
