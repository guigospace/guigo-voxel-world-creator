import { defineTexture } from './registry.js';
import type { JsonValue, TextureDefinition } from '../core/types.js';

/** Built-in textures. Ids are stable: generators and saved worlds depend on them. */
const t = (id: string, pattern: string, colors: string[], accent?: string, options?: Record<string, JsonValue>, extra: Partial<TextureDefinition> = {}): void => {
  defineTexture({ id, pattern, colors, ...(accent ? { accent } : {}), ...(options ? { options } : {}), tags: id.split('_'), ...extra });
};

// ground (top mapping)
const top: Partial<TextureDefinition> = { mapping: 'top' };
t('grass', 'blotches', ['#4F8A38', '#5A9A3E', '#66A845'], '#86C25A', { size: 6, accentChance: 0.04 }, top);
t('grass_dry', 'blotches', ['#93924A', '#A29F52', '#B3AC5E'], '#C7BE74', { size: 6, accentChance: 0.05 }, top);
t('grass_dark', 'blotches', ['#35642D', '#3E7233', '#48803A'], '#5F9548', { size: 6, accentChance: 0.04 }, top);
t('dirt', 'blotches', ['#6E4D31', '#7B573A', '#876243'], '#9A7553', { size: 4, accentChance: 0.05 }, top);
t('dirt_path', 'blotches', ['#94744C', '#A08058', '#AC8C62'], '#7F6340', { size: 4, accentChance: 0.07 }, top);
t('farmland', 'stripes', ['#5A3D27', '#6B4A30', '#76543A'], undefined, { width: 1, direction: 'v' }, top);
t('mud', 'blotches', ['#4C3A2B', '#574433', '#614D3A'], undefined, { size: 5 }, top);
t('sand', 'blotches', ['#D9C48D', '#E2CE98', '#EAD8A6'], '#C9B27B', { size: 8, accentChance: 0.03 }, top);
t('red_sand', 'blotches', ['#B5673A', '#C07345', '#CC8152'], '#A0572F', { size: 8, accentChance: 0.03 }, top);
t('gravel', 'speckle', ['#7F8084', '#8F9094', '#9D9EA1', '#74757A'], '#B4B5B7', { accentChance: 0.05 }, top);
t('snow', 'blotches', ['#E3EBF2', '#EDF3F8', '#F7FAFD'], undefined, { size: 9 }, top);
t('ice', 'veins', ['#A5D0E6', '#B4DBEE', '#C3E5F4'], '#E4F5FC', { size: 9, width: 0.03 }, top);
t('ash', 'blotches', ['#3B383A', '#464345', '#514D4F'], '#6B3A2A', { size: 5, accentChance: 0.02 }, top);
t('moss', 'blotches', ['#4B6F2E', '#577F36', '#648E3F'], '#7DA551', { size: 4, accentChance: 0.05 });
t('forest_floor', 'blotches', ['#4D5A2C', '#5B5330', '#5E6B34'], '#8A5A2C', { size: 4, accentChance: 0.08 }, top);
t('swamp', 'blotches', ['#46522F', '#505C36', '#3E4A2E'], '#6B7A3C', { size: 5, accentChance: 0.05 }, top);
t('savanna', 'blotches', ['#B0993F', '#BDA54A', '#A58C3A'], '#8F9A45', { size: 6, accentChance: 0.05 }, top);

// stone
t('stone', 'blotches', ['#7C8087', '#8A8F96', '#969BA2'], '#6C7077', { size: 5, accentChance: 0.03 });
t('dark_stone', 'blotches', ['#484B52', '#53565E', '#5E626A'], '#3D4046', { size: 5, accentChance: 0.03 });
t('stone_bricks', 'bricks', ['#85898F', '#91959B', '#9B9FA5', '#7D8187'], '#64686F', { width: 6, height: 3 });
t('dark_stone_bricks', 'bricks', ['#4C4F57', '#575A62', '#60646C'], '#383B41', { width: 6, height: 3 });
t('mossy_stone_bricks', 'bricks', ['#7F8782', '#8A9288', '#6F8258', '#92979B'], '#5C6B48', { width: 6, height: 3 });
t('castle_stone', 'bricks', ['#9A9486', '#A59F90', '#AFA99A', '#908A7D'], '#746F64', { width: 8, height: 4 });
t('sandstone', 'bricks', ['#D2B67F', '#DBC08A', '#E2CA97'], '#B4975F', { width: 7, height: 3 });
t('limestone', 'bricks', ['#D3CDBC', '#DDD7C7', '#E6E1D3'], '#B7B09D', { width: 8, height: 4 });
t('cobblestone', 'cobble', ['#7D8188', '#8C9097', '#9A9EA4', '#727780'], '#565A61', { size: 4 });
t('mossy_cobblestone', 'cobble', ['#7D8188', '#8C9097', '#6B7F4C', '#727780'], '#4A5838', { size: 4 });
t('cobbled_street', 'cobble', ['#8A8378', '#979085', '#A39C90', '#7E776D'], '#655F56', { size: 4 }, top);
t('flagstone', 'cobble', ['#8F8D88', '#9B9994', '#A7A5A0'], '#706E6A', { size: 7, joint: 0.12 }, top);
t('paving_stone', 'tiles', ['#9A9C9F', '#A5A7AA', '#909295'], '#76787B', { size: 6, checker: 0 }, top);
t('marble', 'veins', ['#E4E2DE', '#EBE9E6', '#F2F1EE'], '#BDBAB6', { size: 10, width: 0.025 });
t('black_marble', 'veins', ['#26262B', '#2D2D33', '#34343B'], '#7E7B78', { size: 10, width: 0.025 });
t('obsidian', 'veins', ['#1C1526', '#241B31', '#2B213A'], '#5A3F7E', { size: 6, width: 0.03 });
t('basalt', 'boards', ['#3D3F45', '#474A50', '#50535A'], '#2A2C30', { width: 4 });
t('red_brick', 'bricks', ['#9A4B38', '#A65541', '#B0604A', '#8E4332'], '#C2B5A2', { width: 5, height: 2 });
t('brown_brick', 'bricks', ['#7D5740', '#89624A', '#936C53'], '#A89A86', { width: 5, height: 2 });

// wood
t('oak_planks', 'planks', ['#9C6B3C', '#A87645', '#B4824F'], '#5F3F22');
t('dark_oak_planks', 'planks', ['#5B3B22', '#66442A', '#704D31'], '#33200F');
t('birch_planks', 'planks', ['#CDB382', '#D6BE8E', '#DEC89B'], '#94794C');
t('pine_planks', 'planks', ['#B88A52', '#C2955D', '#CC9F67'], '#7B572D');
t('old_planks', 'planks', ['#7B7063', '#867B6D', '#6F6558'], '#443C33');
t('oak_floor', 'planks', ['#9C6B3C', '#A87645', '#B4824F'], '#5F3F22', undefined, top);
t('dark_oak_floor', 'planks', ['#5B3B22', '#66442A', '#704D31'], '#33200F', undefined, top);
t('oak_boards', 'boards', ['#94643A', '#A06E40', '#AB7848'], '#54371D');
t('dark_oak_boards', 'boards', ['#553720', '#603F26', '#6A472C'], '#2E1C0D');
t('oak_beam', 'fibers', ['#7A5026', '#855A2E', '#8F6335'], '#5E3C1B');
t('dark_oak_beam', 'fibers', ['#4A2F1A', '#533620', '#5C3D25'], '#352010');
t('log_wall', 'planks', ['#7E5530', '#8A5F37', '#956A40'], '#432A14', { width: 4, length: 40 });
t('oak_bark', 'fibers', ['#6B4423', '#7B5230', '#8A5F38'], '#4C2F17');
t('birch_bark', 'fibers', ['#DCD8CC', '#E6E2D7', '#EFECE3'], '#3E3A35', { length: 2, direction: 'u', accentChance: 0.12 });
t('pine_bark', 'fibers', ['#5C3B26', '#68452D', '#735036'], '#3E2617');
t('dead_wood', 'fibers', ['#82786B', '#8E8475', '#9A9081'], '#5C5449');

// foliage
t('oak_leaves', 'blotches', ['#2F6329', '#3E7D33', '#52913D', '#67A646'], '#8FC45A', { size: 3, accentChance: 0.06 });
t('birch_leaves', 'blotches', ['#6C9A3A', '#80AC45', '#96BD54'], '#BCD67A', { size: 3, accentChance: 0.06 });
t('pine_needles', 'blotches', ['#1F4A2E', '#285A38', '#326A43'], '#4A8458', { size: 3, accentChance: 0.05 });
t('autumn_leaves', 'blotches', ['#B5491F', '#CE6A24', '#DE8B2D', '#E8AA3C'], '#F2C957', { size: 3, accentChance: 0.06 });
t('cherry_leaves', 'blotches', ['#DC8BA9', '#E8A1BB', '#F2B8CC'], '#FBDCE6', { size: 3, accentChance: 0.08 });
t('palm_leaves', 'blotches', ['#3C7F34', '#4B943D', '#5DA84A'], '#83C062', { size: 3, accentChance: 0.05 });
t('hedge', 'blotches', ['#2D5C2A', '#376B32', '#427A3B'], '#5B9450', { size: 2, accentChance: 0.05 });

// walls and roofs
t('plaster_white', 'blotches', ['#E2DACA', '#E9E2D4', '#F0EADD'], '#CFC5B2', { size: 7, accentChance: 0.02 });
t('plaster_cream', 'blotches', ['#D9C39A', '#E0CCA5', '#E7D5B1'], '#C3AB80', { size: 7, accentChance: 0.02 });
t('plaster_ochre', 'blotches', ['#C58F4B', '#CE9A56', '#D6A562'], '#AE7A3A', { size: 7, accentChance: 0.02 });
t('plaster_rose', 'blotches', ['#C98A78', '#D29685', '#DAA392'], '#B47564', { size: 7, accentChance: 0.02 });
t('plaster_blue', 'blotches', ['#8FA9BA', '#9BB4C4', '#A8BFCE'], '#7A95A7', { size: 7, accentChance: 0.02 });
t('adobe', 'blotches', ['#B98257', '#C38D61', '#CC986C'], '#A67148', { size: 6, accentChance: 0.03 });
t('thatch', 'fibers', ['#B8953F', '#C6A34B', '#D3B159'], '#8B6E2C', { length: 5 });
t('red_roof_tiles', 'shingles', ['#9C3F2B', '#AA4A33', '#B6563C'], '#5E2216');
t('orange_roof_tiles', 'shingles', ['#BC6533', '#C8713C', '#D27E48'], '#7B3D1A');
t('blue_roof_tiles', 'shingles', ['#3D5A78', '#466586', '#507193'], '#243850');
t('green_roof_tiles', 'shingles', ['#3C6A50', '#46775B', '#508467'], '#234232');
t('slate_roof', 'shingles', ['#4B515C', '#555B66', '#5F6671'], '#2F343C');
t('wood_shingles', 'shingles', ['#6F4C2D', '#7B5534', '#875F3C'], '#412A16');

// metal, glass and precious
t('iron', 'blotches', ['#7D8691', '#858E99', '#8D96A1'], undefined, { size: 5 });
t('dark_iron', 'blotches', ['#3F444C', '#464B54', '#4D535C'], undefined, { size: 5 });
t('rusty_iron', 'blotches', ['#7A5B49', '#8A5E42', '#75706C'], '#A3602F', { size: 3, accentChance: 0.08 });
t('gold', 'blotches', ['#D9A72E', '#E3B33A', '#EDC04A'], '#FCE38A', { size: 4, accentChance: 0.05 });
t('copper', 'blotches', ['#B06A3C', '#BA7445', '#C47F50'], undefined, { size: 5 });
t('bronze', 'blotches', ['#8E6B36', '#99753E', '#A47F47'], undefined, { size: 5 });
t('glass', 'blotches', ['#A9CBD6', '#B4D4DE', '#BFDCE5'], '#E6F4F8', { size: 5, accentChance: 0.03 }, { glass: true });
t('window_glass', 'blotches', ['#7FA3B4', '#88ABBB', '#8FB2C2'], undefined, { size: 4 }, { glass: true });
t('window_glass_lit', 'blotches', ['#FFCF78', '#FFD88C', '#FFE0A0'], undefined, { size: 4 }, { glass: true, glow: true });
t('window_lit', 'blotches', ['#FFD27A', '#FFDB8F', '#FFE4A6'], undefined, { size: 4 }, { glow: true });
t('stained_glass', 'tiles', ['#B8323A', '#2F5FA8', '#D9A72E', '#2F8A58'], '#2A2A2E', { size: 2 }, { glass: true });
t('coal_ore', 'speckle', ['#7C8087', '#8A8F96', '#969BA2'], '#23252A', { accentChance: 0.14 });
t('iron_ore', 'speckle', ['#7C8087', '#8A8F96', '#969BA2'], '#C08A64', { accentChance: 0.13 });
t('gold_ore', 'speckle', ['#7C8087', '#8A8F96', '#969BA2'], '#F0C040', { accentChance: 0.11 });
t('crystal_blue', 'blotches', ['#5FC4F0', '#7AD2F6', '#98E0FB'], '#D8F6FF', { size: 3, accentChance: 0.06 }, { glow: true });
t('crystal_purple', 'blotches', ['#A05FE0', '#B277EC', '#C592F5'], '#EBD6FF', { size: 3, accentChance: 0.06 }, { glow: true });
t('crystal_green', 'blotches', ['#4FD08A', '#69DD9E', '#88E9B4'], '#D6FCE6', { size: 3, accentChance: 0.06 }, { glow: true });

// cloth, food, light
t('cloth_red', 'blotches', ['#A52F2F', '#B03737', '#BA4040'], undefined, { size: 3 });
t('cloth_blue', 'blotches', ['#2F4F94', '#37589F', '#4062AA'], undefined, { size: 3 });
t('cloth_green', 'blotches', ['#2F7040', '#377B49', '#408652'], undefined, { size: 3 });
t('cloth_yellow', 'blotches', ['#CC9F33', '#D6A93C', '#DFB447'], undefined, { size: 3 });
t('cloth_purple', 'blotches', ['#6B3A8C', '#754396', '#7F4DA0'], undefined, { size: 3 });
t('cloth_white', 'blotches', ['#E0DBD0', '#E8E3D9', '#EFEBE2'], undefined, { size: 3 });
t('cloth_black', 'blotches', ['#26262B', '#2D2D32', '#33333A'], undefined, { size: 3 });
t('canvas', 'blotches', ['#CDBF9D', '#D5C8A7', '#DDD1B2'], undefined, { size: 4 });
t('leather', 'blotches', ['#6E4427', '#7A4D2E', '#855636'], undefined, { size: 3 });
t('carpet_red', 'tiles', ['#9C2B2B', '#A83434'], '#D2A53C', { size: 5 }, top);
t('carpet_blue', 'tiles', ['#2B4586', '#335092'], '#C9CDD8', { size: 5 }, top);
t('hay', 'fibers', ['#CFA93F', '#DAB64C', '#E4C25B'], '#A58229', { length: 4, direction: 'u' });
t('wheat', 'fibers', ['#D2AC45', '#DDB951', '#C49C38'], '#8FA045', { length: 4 });
t('paper', 'blotches', ['#E6DCC0', '#EDE4CB', '#F3ECD6'], undefined, { size: 5 });
t('books', 'stripes', ['#8A2E2E', '#2E4F7E', '#3B6B3F', '#8A6A2A', '#5B3A78', '#4A3628'], undefined, { width: 1 });
t('bone', 'blotches', ['#D8D0BA', '#E1DAC6', '#EAE4D2'], undefined, { size: 4 });
t('fire', 'blotches', ['#D8341C', '#FF7A1E', '#FFC23A', '#FFF2A6'], undefined, { size: 2 }, { glow: true });
t('ember', 'speckle', ['#3A2420', '#5A2A1C', '#E0571E'], '#FFB23A', { accentChance: 0.12 }, { glow: true });
t('lamp_light', 'blotches', ['#FFE08A', '#FFE9A8', '#FFF3CC'], undefined, { size: 3 }, { glow: true });
t('magic_glow', 'blotches', ['#7C5CFF', '#9A7DFF', '#54D6FF'], '#FFFFFF', { size: 3, accentChance: 0.05 }, { glow: true });
t('lava', 'veins', ['#7A1E0C', '#B4320F', '#E8601A'], '#FFC23A', { size: 6, width: 0.08 }, { glow: true });
t('water', 'blotches', ['#2F74A8', '#3A82B5', '#4690C2'], '#A9DAEE', { size: 7, accentChance: 0.02 }, top);
