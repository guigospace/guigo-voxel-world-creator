import { defineTexture } from '../textures/registry.js';

/** Low-contrast woods and fabrics that read well at the 5 cm furniture voxel. */
const wood = (id: string, description: string, colors: string[], accent: string): void => {
  defineTexture({ id, description, pattern: 'planks', colors, accent, options: { width: 5, length: 48 }, tags: ['furniture', 'wood', ...id.split('_')] });
};
wood('polished_oak', 'Warm furniture oak', ['#A8713F', '#AD7643', '#B27B48'], '#7E5029');
wood('polished_walnut', 'Dark elegant furniture wood', ['#5E3A24', '#633E27', '#69432B'], '#3B2313');
wood('polished_pine', 'Light yellow furniture wood', ['#CB9C60', '#D0A266', '#D5A86D'], '#9C7040');
wood('polished_mahogany', 'Reddish noble furniture wood', ['#7B3A27', '#81402B', '#874530'], '#4E2115');
wood('worn_wood', 'Old grey-brown furniture wood', ['#7D6B57', '#84725E', '#8B7965'], '#54463A');
wood('painted_white', 'White painted furniture', ['#DDD8CC', '#E1DCD1', '#E6E1D6'], '#B3AC9C');
wood('painted_blue', 'Blue painted furniture', ['#4F7691', '#547B96', '#59809B'], '#365469');
wood('painted_green', 'Green painted furniture', ['#5A7D5A', '#5F825F', '#648764'], '#3E5A40');

const quilt = (id: string, a: string, b: string, accent: string): void => {
  defineTexture({ id, description: 'Checkered bed quilt', pattern: 'tiles', colors: [a, b], accent, options: { size: 4, grout: 1 }, mapping: 'top', tags: ['furniture', 'cloth', ...id.split('_')] });
};
quilt('quilt_red', '#A83A36', '#C4574C', '#E4C9A0');
quilt('quilt_blue', '#3C5E96', '#5479AE', '#DCD6C4');
quilt('quilt_green', '#4B7A4C', '#6A9660', '#E2D9B0');
quilt('quilt_patchwork', '#B5654A', '#D9B25F', '#5B7F8C');
