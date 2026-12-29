import { defineTexture } from '../textures/registry.js';

/** Textures used only by props and points of interest. */
const cloth = (id: string, a: string, b: string): void => {
  defineTexture({ id, pattern: 'stripes', colors: [a, a, a, b, b, b], options: { width: 1, direction: 'v' }, tags: ['cloth', 'awning', 'striped'], description: 'Striped cloth for tents and awnings' });
};
cloth('striped_red', '#B03737', '#E8E3D9');
cloth('striped_blue', '#37589F', '#E8E3D9');
cloth('striped_green', '#377B49', '#E8E3D9');
cloth('striped_yellow', '#D6A93C', '#E8E3D9');
export const STRIPED = { red: 'striped_red', blue: 'striped_blue', green: 'striped_green', yellow: 'striped_yellow' } as const;
