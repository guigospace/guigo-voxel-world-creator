import { defineTexture } from '../textures/registry.js';
import type { JsonValue, TextureDefinition } from '../core/types.js';

/** Nature textures. Patches are larger than in the shared foliage so big canopies merge into fewer triangles. */
const t = (id: string, pattern: string, colors: string[], accent?: string, options?: Record<string, JsonValue>, extra: Partial<TextureDefinition> = {}): void => {
  defineTexture({ id, pattern, colors, ...(accent ? { accent } : {}), ...(options ? { options } : {}), tags: ['nature', ...id.split('_')], ...extra });
};

// canopies
const leaves = { size: 5, accentChance: 0.025 };
t('canopy_oak', 'blotches', ['#356B2C', '#437F35', '#539140'], '#7DB455', leaves);
t('canopy_birch', 'blotches', ['#7DA63F', '#8FB84B', '#A3C85B'], '#C9DE80', leaves);
t('canopy_pine', 'blotches', ['#1F4A2F', '#275839', '#306744'], '#4A8458', leaves);
t('canopy_autumn', 'blotches', ['#C4541F', '#D66E25', '#E2882E'], '#F0B54A', leaves);
t('canopy_red', 'blotches', ['#98301F', '#AE3D24', '#C24C2A'], '#DE7038', leaves);
t('canopy_gold', 'blotches', ['#D2922A', '#DEA536', '#E8B948'], '#F5D877', leaves);
t('canopy_cherry', 'blotches', ['#DF8FAC', '#EAA6BF', '#F3BCCF'], '#FCE2EA', leaves);
t('canopy_willow', 'blotches', ['#6B8F3A', '#7BA044', '#8BB051'], '#A9C96C', leaves);
t('canopy_jungle', 'blotches', ['#1F6A35', '#2A7D3E', '#389149'], '#66B45A', leaves);
t('canopy_acacia', 'blotches', ['#6C8033', '#7B8F3B', '#8B9E46'], '#A9B65E', leaves);
t('canopy_cypress', 'blotches', ['#2B5232', '#34603A', '#3F6F43'], '#5B8A55', leaves);
t('frond', 'blotches', ['#3F8A36', '#4F9B3F', '#61AD4B'], '#8BC765', { size: 4, accentChance: 0.03 });

// barks
t('jungle_bark', 'fibers', ['#7A6A50', '#87765A', '#938265'], '#5D5039', { length: 9 });
t('cherry_bark', 'fibers', ['#5A3A34', '#66443D', '#724E46'], '#3E2723', { length: 4 });
t('palm_bark', 'stripes', ['#8D7048', '#9B7D52', '#7A5F3B'], undefined, { width: 1, direction: 'v' });
t('acacia_bark', 'fibers', ['#6E5842', '#7B644C', '#887056'], '#4E3D2D', { length: 7 });
t('baobab_bark', 'fibers', ['#93806C', '#9F8C77', '#AB9882'], '#77654F', { length: 12 });
t('log_end', 'speckle', ['#C49A62', '#CDA56E', '#B98E56']);

// plants
t('cactus_skin', 'stripes', ['#3F7D42', '#4B8C4C', '#4B8C4C'], undefined, { width: 1 });
t('mushroom_red', 'blotches', ['#B62A22', '#C5352B', '#D14236'], undefined, { size: 5 });
t('mushroom_brown', 'blotches', ['#8A5A36', '#976640', '#A4734B'], undefined, { size: 5 });
t('mushroom_blue', 'blotches', ['#2E7FC4', '#3C93D6', '#52A8E6'], '#B8ECFF', { size: 4, accentChance: 0.05 }, { glow: true });
t('mushroom_stem', 'fibers', ['#E5DCC6', '#EDE5D2', '#D9CEB5'], '#C7BA9D', { length: 6 });
t('bamboo_cane', 'speckle', ['#8FAE48', '#99B851', '#86A440']);
t('coral_pink', 'speckle', ['#E8627E', '#EF7690', '#F48CA3']);
t('coral_orange', 'speckle', ['#EC7B3C', '#F28D50', '#F7A067']);
t('coral_violet', 'speckle', ['#8A5BC4', '#9A6DD1', '#AA80DC']);

// rock and crystal
t('boulder', 'blotches', ['#777B80', '#84888D', '#909499'], '#A3A7AB', { size: 7, accentChance: 0.015 });
t('red_rock', 'stripes', ['#A85B38', '#B4663F', '#BC7049', '#9C5233', '#C27C53'], undefined, { width: 2, direction: 'v' });
t('sand_rock', 'stripes', ['#CBAA72', '#D5B67F', '#DCC08B', '#C1A068', '#D8BB85'], undefined, { width: 2, direction: 'v' });
t('cave_rock', 'blotches', ['#4F4B4C', '#5B5757', '#676362'], '#767170', { size: 8, accentChance: 0.012 });
t('cave_floor', 'blotches', ['#5D544B', '#695F55', '#746A5F'], '#847A6E', { size: 7, accentChance: 0.02 }, { mapping: 'top' });
// long vertical streaks read as crystal faces even though glowing voxels receive no light
const gem = (id: string, colors: string[], accent: string): void => t(id, 'fibers', colors, accent, { length: 14, accentChance: 0.14 }, { glow: true });
gem('gem_blue', ['#3FA9E0', '#5FC4F0', '#86DAF8'], '#D8F6FF');
gem('gem_purple', ['#8644CC', '#A05FE0', '#BB84F0'], '#EBD6FF');
gem('gem_green', ['#2FB06C', '#4FD08A', '#80E6AE'], '#D6FCE6');
gem('gem_pink', ['#DB4C9E', '#F06BB8', '#F893CE'], '#FFE0F2');
gem('gem_amber', ['#D97C16', '#F0982A', '#FAB852'], '#FFEBBD');
gem('gem_red', ['#C0262E', '#E03A3F', '#F06468'], '#FFD0CC');
