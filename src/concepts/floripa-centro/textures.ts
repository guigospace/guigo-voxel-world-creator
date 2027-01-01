import type { JsonValue } from '../../core/types.js';
import { blend, definePattern, num, tone } from '../../textures/patterns.js';
import { defineTexture } from '../../textures/registry.js';
import { hash2 } from '../../core/rng.js';

/** Painted walls, Portuguese paving and steel of the historic centre of Florianópolis. Plain on purpose: large faces stay cheap. */
const t = (id: string, pattern: string, colors: string[], accent?: string, options?: Record<string, JsonValue>, floor = false): void => {
  defineTexture({ id, pattern, colors, ...(accent ? { accent } : {}), ...(options ? { options } : {}), ...(floor ? { mapping: 'top' as const } : {}), tags: ['florianopolis', ...id.split('_')] });
};
definePattern({
  id: 'sea-waves', description: 'Portuguese stone paving: thin dark waves (accent) over a light ground',
  options: { period: 'distance between waves in voxels (8)', swing: 'height of the wave (3)', length: 'length of one wave (22)', width: 'width of the dark line (1.6)' },
  create: (c) => {
    const period = num(c, 'period', 8), swing = num(c, 'swing', 3), length = num(c, 'length', 22), width = num(c, 'width', 1.6);
    return (u, v) => {
      const ground = tone(c, hash2(u, v, c.seed)), d = v + 0.5 + swing * Math.sin((u / length) * Math.PI * 2), at = d - Math.floor(d / period) * period;
      return at < width ? blend(ground, c.accent, 0.85) : ground;
    };
  },
});
t('fl_ocre', 'blotches', ['#DDAA4C', '#E2B154', '#E6B75D'], undefined, { size: 22 });
t('fl_ocre_velho', 'blotches', ['#CF9C3C', '#D8A847', '#DEB155'], '#B5832F', { size: 14, accentChance: 0.004 });
t('fl_rosa', 'blotches', ['#C4787C', '#CA8084', '#CF888B'], undefined, { size: 22 });
t('fl_rosa_frisos', 'stripes', ['#CA8084', '#CA8084', '#CA8084', '#A9636A'], undefined, { width: 1, direction: 'v' });
t('fl_branco', 'solid', ['#F1ECE0']);
t('fl_branco_sombra', 'solid', ['#DCD5C6']);
t('fl_verde', 'solid', ['#1F4B3D']);
t('fl_toldo', 'stripes', ['#1E5A44', '#246650'], undefined, { width: 3 });
t('fl_porta', 'boards', ['#33241C', '#3C2B21'], '#241912', { width: 3 });
t('fl_vidro', 'solid', ['#2E3B45']);
t('fl_ferro', 'solid', ['#23292B']);
t('fl_telha', 'shingles', ['#A54F33', '#B1593B', '#BB6444'], '#7A3624', { width: 4, height: 3 });
t('fl_granito', 'blotches', ['#8C8880', '#97938A', '#A19D94'], undefined, { size: 9 });
t('fl_estatua', 'solid', ['#D9D2C4']);
t('fl_bronze', 'solid', ['#4B4A3C']);
t('fl_petit_pave', 'sea-waves', ['#BDB6A8', '#C4BDAF', '#B7B0A2'], '#57534D', {}, true);
t('fl_calcada', 'speckle', ['#A39D91', '#A9A397', '#9D978B'], undefined, {}, true);
t('fl_paralelepipedo', 'speckle', ['#6F6B65', '#75716B', '#7B7771', '#6A6660'], undefined, {}, true);
t('fl_casca', 'fibers', ['#6E6354', '#7A6E5D', '#857866'], '#544A3E', { length: 7 });
t('fl_aco', 'solid', ['#7C878D']);
t('fl_aco_escuro', 'solid', ['#616C73']);
t('fl_mata', 'speckle', ['#3C6B3B', '#447643', '#4D804A', '#386537']);
t('fl_predio', 'solid', ['#DAD8D2']);
t('fl_agua_funda', 'solid', ['#1E4C60']);
