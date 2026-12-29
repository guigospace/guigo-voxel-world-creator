/** Measures shared by walls, towers, gatehouses and the composers, so the pieces always meet. */

/** Voxel edge of walls and towers. */
export const VOXEL = 0.2;
/** Lengths of wall segments are multiples of this (two voxels, so the pivot stays centred). */
export const LENGTH_STEP = VOXEL * 2;
export const WALL_THICKNESS = 2.4;
/** Height of the walkway floor. The parapet and merlons stand above it. */
export const WALL_HEIGHT = 6;
export const TOWER_RADIUS = 3;
/** Thickness of the tower walls. */
export const TOWER_SHELL = 0.8;
/** Tower deck above the walkway: one room between them. */
export const TOWER_RISE = 4;
/** How far crowns, corbels and wall feet project (metres). */
export const OVERHANG = 0.4;
/** Buttresses project this much from the outer face of the wall. */
export const BUTTRESS = 0.6;
/** Parapet height in voxels. */
export const PARAPET = 5;

export const GATE_CLEAR_WIDTH = 4;
export const GATEHOUSE_WIDTH = 12.8;
/** Lowest walkway that leaves a passage 4 m high under it. */
export const GATEHOUSE_MIN_HEIGHT = 5.2;
/** Distance from the wall axis to the front and back of a gatehouse. */
export const GATEHOUSE_FRONT = 4;
export const GATEHOUSE_BACK = 2.4;
