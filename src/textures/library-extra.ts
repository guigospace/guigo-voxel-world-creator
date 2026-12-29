import { defineTexture } from './registry.js';
import type { JsonValue, TextureDefinition } from '../core/types.js';

/** Second set of built-in textures: decorated, aged and layered surfaces. Ids are stable. */
const t = (id: string, pattern: string, description: string, colors: string[], accent?: string, options?: Record<string, JsonValue>, extra: Partial<TextureDefinition> = {}): void => {
  defineTexture({ id, description, pattern, colors, ...(accent ? { accent } : {}), ...(options ? { options } : {}), tags: [...id.split('_'), pattern], ...extra });
};
const top: Partial<TextureDefinition> = { mapping: 'top' }, glow: Partial<TextureDefinition> = { glow: true }, glass: Partial<TextureDefinition> = { glass: true };
type LayerOptions = { texture: string; mask: string; amount?: number; size?: number; height?: number; opacity?: number };
const layered = (id: string, description: string, color: string, base: string, layers: LayerOptions[], extra: Partial<TextureDefinition> = {}): void =>
  t(id, 'composite', description, [color], undefined, { base, layers: layers as unknown as JsonValue }, extra);

// small pieces used by the layered textures below
t('petals', 'speckle', 'Mixed flower petals', ['#F2F0E4', '#F0D24A', '#D9648A', '#8E6CC9', '#E2584A']);
t('patina_green', 'blotches', 'Oxidised copper', ['#5E9E8A', '#6DAE99', '#7FBCA8'], undefined, { size: 4 });

// ground
t('clay', 'cracked', 'Smooth reddish clay with fine cracks', ['#A8694A', '#B07252', '#B87B5A'], '#8A5239', { size: 11, width: 0.05 }, top);
t('cracked_earth', 'cracked', 'Dry lake bed broken into plates', ['#B39468', '#BD9E72', '#A98A5E'], '#6F5638', { size: 8, width: 0.12 }, top);
t('salt_flat', 'cracked', 'White salt plates', ['#E6E2D8', '#EEEBE3', '#F4F2EC'], '#CFC7B6', { size: 10, width: 0.07 }, top);
t('sand_ripples', 'ripples', 'Dune sand shaped by the wind', ['#D6BF86', '#DFC993', '#E6D29F'], '#EFDFB4', { size: 8, wobble: 5 }, top);
t('tundra', 'blotches', 'Cold ground with lichen', ['#7C7F5C', '#8A8A66', '#6F7553'], '#A9A98A', { size: 6, accentChance: 0.06 }, top);
layered('grass_flowers', 'Meadow with small flowers', '#5A9A3E', 'grass', [{ texture: 'petals', mask: 'speckle', amount: 0.035 }], top);
layered('snow_patchy', 'Grass showing through melting snow', '#E3EBF2', 'grass_dry', [{ texture: 'snow', mask: 'patches', amount: 0.62, size: 9 }], top);
layered('autumn_ground', 'Forest floor covered with fallen leaves', '#8A6A34', 'forest_floor', [{ texture: 'autumn_leaves', mask: 'patches', amount: 0.42, size: 5 }], top);
layered('jungle_floor', 'Dark wet soil with moss', '#3D5226', 'mud', [{ texture: 'moss', mask: 'patches', amount: 0.6, size: 6 }, { texture: 'grass_dark', mask: 'speckle', amount: 0.12 }], top);
layered('overgrown_path', 'Dirt path being reclaimed by grass', '#94744C', 'dirt_path', [{ texture: 'grass', mask: 'patches', amount: 0.36, size: 6 }], top);
layered('overgrown_paving', 'Paving with grass between the stones', '#9B9994', 'flagstone', [{ texture: 'moss', mask: 'patches', amount: 0.34, size: 7 }], top);

// rock and masonry
t('canyon_strata', 'strata', 'Red canyon wall in layers', ['#B4623A', '#C57646', '#D08B58', '#A85532', '#DDA274'], '#8C4327', { thickness: 4, wobble: 3 });
t('cliff_strata', 'strata', 'Grey cliff in layers', ['#74777C', '#83868B', '#8F9297', '#6A6D73'], '#565960', { thickness: 4, wobble: 3 });
t('granite', 'speckle', 'Polished speckled granite', ['#8C8583', '#979090', '#A29B9A'], '#4F4A4B', { accentChance: 0.1 });
t('ashlar_stone', 'ashlar', 'Grey cut stone blocks of mixed sizes', ['#8D9197', '#989CA2', '#A3A7AC', '#83878D'], '#666A71');
t('ashlar_limestone', 'ashlar', 'Pale cut stone blocks of mixed sizes (cathedrals, palaces)', ['#D0C8B2', '#DAD3BF', '#E3DDCB', '#C7BEA6'], '#A79E86');
t('white_brick', 'bricks', 'Whitewashed brick', ['#DCD8D0', '#E6E3DC', '#EFECE6'], '#B9B3A8', { width: 5, height: 2 });
t('dark_brick', 'bricks', 'Sooty dark brick', ['#4E3A37', '#5A4440', '#634C47'], '#2F2523', { width: 5, height: 2 });
t('weathered_stone_bricks', 'weathering', 'Stone bricks with stains, dirt and cracks', ['#91959B'], '#4E514F', { base: 'stone_bricks' });
t('weathered_castle_stone', 'weathering', 'Castle blocks after centuries of rain', ['#A59F90'], '#57523F', { base: 'castle_stone', cracks: 0.35 });
layered('ivy_stone_bricks', 'Stone bricks with ivy climbing from the ground', '#6F8258', 'stone_bricks', [{ texture: 'hedge', mask: 'bottom', height: 16, amount: 0.7, size: 6 }]);
layered('snowy_stone_bricks', 'Stone bricks with patches of snow', '#B9C0C6', 'stone_bricks', [{ texture: 'snow', mask: 'patches', amount: 0.42, size: 6 }]);
t('greek_key', 'carved', 'Marble frieze with a meander', ['#E4E1DA', '#EAE7E1'], '#A79F8F', { motif: 'key' });
t('carved_stone', 'carved', 'Stone panels with carved rosettes', ['#9A9EA3', '#A4A8AD'], '#6B6F75', { motif: 'rosette' });
t('carved_sandstone', 'carved', 'Sandstone with carved zigzags (temples)', ['#D9BE88', '#DFC692'], '#A98A54', { motif: 'zigzag' });
t('carved_arches', 'carved', 'Blind arcade of small arches', ['#CFC7B4', '#D6CFBE'], '#8F8671', { motif: 'arches' });

// floors
t('herringbone_brick', 'herringbone', 'Brick paving in zigzag', ['#9A4F3B', '#A65A44', '#B0664F'], '#6B3A2C', { width: 2, length: 6 }, top);
t('checker_marble', 'tiles', 'Black and white palace floor', ['#ECEAE6', '#2C2C32'], '#8D8A86', { size: 7 }, top);
t('terracotta_tiles', 'tiles', 'Rustic terracotta floor', ['#B96C48', '#C27751', '#AE6340'], '#8A4E34', { size: 5, checker: 0 }, top);
t('hex_tiles_terracotta', 'hexagons', 'Hexagonal terracotta tiles', ['#B5653F', '#C0714A', '#CA7E57'], '#7E452C', { size: 7 }, top);
t('hex_tiles_white', 'hexagons', 'Small white hexagonal tiles (baths, kitchens)', ['#DEE3E4', '#E8ECEC', '#F1F4F4'], '#A3ACAF', { size: 6 }, top);
t('mosaic_roman', 'mosaic', 'Roman floor mosaic with stars', ['#A63D2C', '#2E5570', '#C79A48', '#E6DCC4'], '#B3A68B', { tile: 1, panel: 15, motif: 'star', grout: 0 }, top);
t('mosaic_blue', 'mosaic', 'Blue and white waves (pools, fountains)', ['#1F5C8E', '#3B86B8', '#7FBAD6', '#E3EEF0'], '#C9D6D8', { tile: 2, panel: 12, motif: 'waves' });
t('mosaic_sun', 'mosaic', 'Concentric rings of warm tesserae', ['#D8A034', '#B8452E', '#E9D9B0', '#2F5B66'], '#8E8264', { tile: 2, panel: 13, motif: 'rings' }, top);

// wood
t('walnut_planks', 'planks', 'Dark warm planks for rich interiors', ['#6A4530', '#754E37', '#80583F'], '#3C2417');
t('cherry_planks', 'planks', 'Reddish planks', ['#99553A', '#A66044', '#B06B4E'], '#5B2E1E');
t('oak_herringbone', 'herringbone', 'Oak floor in zigzag', ['#A0703F', '#AB7A48', '#B58552'], '#6A4526', { width: 2, length: 10 }, top);
t('walnut_herringbone', 'herringbone', 'Walnut floor in zigzag', ['#6A4530', '#754E37', '#7F573F'], '#3E2618', { width: 2, length: 10 }, top);
t('oak_parquet', 'parquet', 'Oak parquet squares', ['#A27141', '#AD7C4A', '#B78754'], '#6A4526', { strip: 2, count: 4 }, top);
t('palace_parquet', 'parquet', 'Framed parquet for noble halls', ['#A8773F', '#B3834B', '#5E3B24'], '#4A2D1A', { strip: 2, count: 5, frame: 2 }, top);
t('round_logs', 'logs', 'Cabin wall of round logs', ['#8A5F37', '#956A40', '#9F744A'], '#3D2512');
t('wicker', 'basket', 'Woven wicker (baskets, light fences)', ['#B58B4E', '#C0975A', '#CAA267'], '#6E4F28');
t('painted_boards_red', 'boards', 'Red barn boards', ['#93382C', '#9E4134', '#A84B3C'], '#54201A');
t('painted_boards_blue', 'boards', 'Blue painted boards', ['#4B6E86', '#557992', '#60859D'], '#2B4354');
t('painted_boards_green', 'boards', 'Green painted boards', ['#4E7259', '#587D63', '#63896D'], '#2C4635');
t('painted_boards_white', 'boards', 'White painted boards', ['#DAD7CE', '#E3E0D8', '#EBE9E2'], '#A19C90');

// walls and roofs
t('wallpaper_damask_red', 'wallpaper', 'Red damask wallpaper', ['#7E2430', '#94404A'], '#B5656A', { motif: 'damask' });
t('wallpaper_damask_green', 'wallpaper', 'Green damask wallpaper', ['#35574A', '#486C5D'], '#7D9C84', { motif: 'damask' });
t('wallpaper_fleur_blue', 'wallpaper', 'Blue wallpaper with golden lilies', ['#2D4674', '#8A7A45'], '#D2B25A', { motif: 'fleur' });
t('wallpaper_flowers', 'wallpaper', 'Cream wallpaper with small flowers', ['#EADFC4', '#7F9A66'], '#C9707A', { motif: 'flower', stripes: 1 });
t('tapestry', 'wallpaper', 'Heavy cloth with golden diamonds', ['#5E2440', '#C39A3C'], '#A8783A', { motif: 'diamond', gap: 1 });
t('plaster_aged', 'weathering', 'Old plaster with stains and a dirty base', ['#E2D8C2'], '#8E7E62', { base: 'plaster_white', stains: 0.2, dirt: 6 });
layered('plaster_ruined', 'Fallen plaster showing the bricks', '#D9C39A', 'plaster_cream', [{ texture: 'red_brick', mask: 'patches', amount: 0.32, size: 9 }]);
t('copper_roof', 'scales', 'Green oxidised copper scales (domes)', ['#5FA08A', '#6BAC96', '#79B8A3'], '#35695A', { width: 6, height: 4 });
t('scale_roof_red', 'scales', 'Rounded red clay tiles', ['#A4452F', '#B15139', '#BC5E45'], '#642418', { width: 6, height: 4 });
layered('mossy_roof', 'Wooden shingles with moss', '#7B5534', 'wood_shingles', [{ texture: 'moss', mask: 'patches', amount: 0.4, size: 6 }]);

// metal, glass, cloth
t('steel_plates', 'plates', 'Riveted steel sheets', ['#7E8791', '#88919B', '#929BA5'], '#4A5159');
t('brass_plates', 'plates', 'Riveted brass (machines, airships)', ['#B08A3E', '#BB9548', '#C5A053'], '#6B4F1C', { width: 10, height: 7 });
layered('copper_patina', 'Copper with green patina', '#7FA08A', 'copper', [{ texture: 'patina_green', mask: 'patches', amount: 0.5, size: 5 }]);
t('leaded_glass', 'lattice', 'Window of small panes in diamonds', ['#A6C8D2', '#B3D2DB', '#C0DCE4'], '#3B3E44', { size: 6 }, glass);
t('leaded_glass_lit', 'lattice', 'Leaded window lit from inside', ['#FFD07A', '#FFDA92', '#FFE4AC'], '#6A4A24', { size: 6 }, { ...glow, ...glass });
t('plaid_red', 'plaid', 'Red tartan', ['#A83232', '#3A2A35'], '#E3C06A');
t('plaid_green', 'plaid', 'Green tartan', ['#3C6A48', '#22364A'], '#D8D3BC');
t('carpet_persian', 'mosaic', 'Persian rug in red, blue and gold', ['#D2A545', '#2C4470', '#8F2A2E'], '#6E1F26', { tile: 1, panel: 13, motif: 'star', grout: 0 }, top);

// creatures, magic and liquids
t('dragon_scales', 'scales', 'Dark red dragon hide', ['#7A1F24', '#8A282B', '#9A3432'], '#360C12', { width: 8, height: 5 });
t('fish_scales', 'scales', 'Silver blue fish skin', ['#7FA3B8', '#8FB2C6', '#A1C1D2'], '#4B6A80', { width: 6, height: 4 });
t('honeycomb', 'hexagons', 'Wax cells with honey', ['#E09A24', '#EBAA35', '#F3BB4C'], '#9A5E14', { size: 6 });
t('lava_crust', 'cracked', 'Black crust over glowing lava', ['#2A1F1F', '#332525', '#3C2C2A'], '#FF7A1E', { size: 9, width: 0.12 }, glow);
t('toxic_sludge', 'veins', 'Bubbling green slime', ['#4F8A1E', '#66A728', '#7FC235'], '#C9F25A', { size: 6, width: 0.05 }, glow);
t('deep_water', 'ripples', 'Dark water with soft waves', ['#1E4F7C', '#235887', '#296292'], '#3D7BA8', { size: 9, wobble: 7 }, top);
t('flame_gradient', 'gradient', 'Flame from white-yellow base to red tip', ['#FFF2A6', '#FFC23A', '#FF7A1E', '#D8341C'], undefined, { from: 0, to: 14 }, glow);
