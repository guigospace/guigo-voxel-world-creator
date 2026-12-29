import { defineTexture } from '../textures/registry.js';

/** Interior surfaces with large plain cells: they merge into few triangles, which matters in buildings with many storeys. */
const top = { mapping: 'top' as const };
defineTexture({ id: 'floorboards_oak', description: 'Wide oak floor boards for interiors (light geometry)', tags: ['floor', 'wood', 'interior'], pattern: 'bricks', colors: ['#9C6B3C', '#A67343', '#AF7D4B'], accent: '#7D5430', options: { width: 17, height: 3 }, ...top });
defineTexture({ id: 'floorboards_dark', description: 'Wide dark oak floor boards for interiors (light geometry)', tags: ['floor', 'wood', 'interior'], pattern: 'bricks', colors: ['#5F3F26', '#69472C', '#724F33'], accent: '#472D1A', options: { width: 17, height: 3 }, ...top });
defineTexture({ id: 'floor_slabs', description: 'Large stone floor slabs for halls, churches and forges', tags: ['floor', 'stone', 'interior'], pattern: 'bricks', colors: ['#908E88', '#9A9892', '#A5A39C'], accent: '#75736D', options: { width: 9, height: 9 }, ...top });
defineTexture({ id: 'floor_terracotta', description: 'Terracotta floor tiles for desert and mediterranean houses', tags: ['floor', 'tiles', 'interior'], pattern: 'bricks', colors: ['#B56F48', '#BE7950', '#C78358'], accent: '#94583A', options: { width: 7, height: 7 }, ...top });
defineTexture({ id: 'clock_face', description: 'White clock dial', tags: ['clock', 'tower'], pattern: 'solid', colors: ['#F3EDDC'] });
