// What every block is: its number in a save, its shape, its pictures and what it is made of.
// Numbers 0 to 17 are in saves made before there were any others. Never change or reuse a number.
export const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, SAND = 4, LOG = 5, LEAVES = 6, PLANKS = 7,
  BRICK = 8, SNOW = 9, GLASS = 10, WATER = 11, LAMP = 12, FLOWER = 13, PINK = 14, BLUE = 15,
  YELLOW = 16, PINE = 17,
  FENCE = 18, LANTERN = 19, SLAB = 20, RUG = 21, TABLE = 22, MUSHROOM = 23, BERRY = 24, BUSH = 25,
  CRYSTAL = 26, CHEST = 27, CHEST_OPEN = 28, COBBLE = 29, RED = 30, ORANGE = 31, GREEN = 32, PURPLE = 33,
  WHITE = 34, NIGHT = 35, STAIR = 36, STONE_STAIR = 40, CHAIR = 44, DOOR = 48, BED = 64,
  RAINBOW = 72, BOUNCE = 73, MUSIC = 74, STARLAMP = 75, CLOUD = 76;
export const COUNT = 77, FIRST_COUNT = 18;

// Ways to face: 0 is away from her when she looks north (-z), then turning left each time.
export const DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];
export const facingOf = (yaw) => ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4;
export const isDoor = (b) => b >= DOOR && b < DOOR + 16;
export const isBed = (b) => b >= BED && b < BED + 8;
export const doorOpen = (b) => isDoor(b) && ((b - DOOR) & 4) !== 0;
// Blocks that come in turned or open kinds, back to the one she picks from the bag.
export function kindOf(b) {
  if (b === CHEST_OPEN) return CHEST;
  if (b === BUSH) return BERRY;
  if (b >= STAIR && b < 48) return b - ((b - STAIR) % 4);
  if (isDoor(b)) return DOOR;
  if (isBed(b)) return BED;
  return b;
}

// name, what it is made of, colour of its crumbs, pictures [top, side, bottom], seconds to dig
const INFO = {
  [GRASS]: ['Grass', 'soft', '#74c043', [0, 1, 2], 0.3], [DIRT]: ['Dirt', 'earth', '#a86f45', [2, 2, 2], 0.3],
  [STONE]: ['Stone', 'stone', '#a9afba', [3, 3, 3], 0.55], [SAND]: ['Sand', 'earth', '#f4d98e', [4, 4, 4], 0.25],
  [LOG]: ['Log', 'wood', '#9a6638', [6, 5, 6], 0.45], [LEAVES]: ['Leaves', 'soft', '#4fb34a', [7, 7, 7], 0.2],
  [PLANKS]: ['Wood', 'wood', '#dca25a', [8, 8, 8], 0.4], [BRICK]: ['Bricks', 'stone', '#e57357', [9, 9, 9], 0.55],
  [SNOW]: ['Snow', 'crisp', '#ffffff', [10, 19, 2], 0.2], [GLASS]: ['Window', 'glass', '#cdeeff', [11, 11, 11], 0.2],
  [WATER]: ['Water', 'water', '#3fb4ea', [12, 12, 12], 0.05], [LAMP]: ['Lamp', 'glass', '#ffd766', [13, 13, 13], 0.3],
  [FLOWER]: ['Flower', 'soft', '#ff6fae', [14, 14, 14], 0.05], [PINK]: ['Heart', 'soft', '#ff86bd', [15, 15, 15], 0.3],
  [BLUE]: ['Bubbles', 'soft', '#4f8ff7', [16, 16, 16], 0.3], [YELLOW]: ['Star', 'soft', '#ffcf33', [17, 17, 17], 0.3],
  [PINE]: ['Pine', 'soft', '#2d8656', [18, 18, 18], 0.2],
  [FENCE]: ['Fence', 'wood', '#dca25a', [43, 43, 43], 0.3], [LANTERN]: ['Lantern', 'glass', '#ffd766', [42, 42, 42], 0.15],
  [SLAB]: ['Half step', 'wood', '#dca25a', [8, 8, 8], 0.35], [RUG]: ['Rug', 'soft', '#ff6f91', [41, 41, 41], 0.1],
  [TABLE]: ['Table', 'wood', '#dca25a', [43, 43, 43], 0.35], [MUSHROOM]: ['Mushroom', 'soft', '#ff6b5e', [20, 20, 20], 0.05],
  [BERRY]: ['Berry bush', 'soft', '#e0458c', [21, 21, 21], 0.2], [BUSH]: ['Berry bush', 'soft', '#4fb34a', [22, 22, 22], 0.2],
  [CRYSTAL]: ['Crystal', 'glass', '#8ff0ff', [23, 23, 23], 0.4], [CHEST]: ['Treasure chest', 'wood', '#c9853f', [25, 24, 25], 0.4],
  [CHEST_OPEN]: ['Treasure chest', 'wood', '#c9853f', [47, 24, 25], 0.4], [COBBLE]: ['Castle stone', 'stone', '#b9bfc9', [48, 48, 48], 0.55],
  [RED]: ['Red', 'soft', '#f0524f', [26, 26, 26], 0.3], [ORANGE]: ['Orange', 'soft', '#ff9a3d', [27, 27, 27], 0.3],
  [GREEN]: ['Green', 'soft', '#58c46a', [28, 28, 28], 0.3], [PURPLE]: ['Purple', 'soft', '#9b6cf0', [29, 29, 29], 0.3],
  [WHITE]: ['White', 'soft', '#ffffff', [30, 30, 30], 0.3], [NIGHT]: ['Midnight', 'soft', '#39407a', [31, 31, 31], 0.3],
  [STAIR]: ['Wood stairs', 'wood', '#dca25a', [8, 8, 8], 0.4], [STONE_STAIR]: ['Stone stairs', 'stone', '#b9bfc9', [48, 48, 48], 0.5],
  [CHAIR]: ['Chair', 'wood', '#dca25a', [43, 43, 43], 0.3], [DOOR]: ['Door', 'wood', '#c9853f', [43, 32, 43], 0.35],
  [BED]: ['Bed', 'soft', '#8fb8ff', [34, 43, 43], 0.35],
  [RAINBOW]: ['Rainbow', 'soft', '#ff9ad5', [36, 36, 36], 0.3], [BOUNCE]: ['Bouncy block', 'soft', '#7fe3c4', [37, 37, 37], 0.3],
  [MUSIC]: ['Music block', 'wood', '#b98cff', [38, 38, 38], 0.3], [STARLAMP]: ['Star lamp', 'glass', '#bfe0ff', [39, 39, 39], 0.3],
  [CLOUD]: ['Cloud', 'soft', '#ffffff', [40, 40, 40], 0.15],
};
const info = (b) => INFO[b] || INFO[kindOf(b)];
export const nameOf = (b) => info(b)[0];
export const madeOf = (b) => info(b)?.[1] || 'soft';
export const colorOf = (b) => info(b)[2];
export const tilesOf = (b) => info(b)[3];
export const digTime = (b) => info(b)[4];

// ---------- the bag ----------
// Found in treasure chests on Wander Isle, one after another.
export const TREASURES = [BOUNCE, RAINBOW, MUSIC, STARLAMP, CLOUD];
export const SHELVES = [
  { name: 'Nature', blocks: [GRASS, DIRT, SAND, STONE, SNOW, LOG, LEAVES, PINE, WATER, FLOWER, MUSHROOM, BERRY, CRYSTAL] },
  { name: 'Walls', blocks: [PLANKS, BRICK, COBBLE, GLASS, STAIR, STONE_STAIR, SLAB, FENCE] },
  { name: 'Home', blocks: [DOOR, BED, TABLE, CHAIR, RUG, LANTERN, LAMP] },
  { name: 'Colours', blocks: [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE, PINK, WHITE, NIGHT] },
  { name: 'Treasures', blocks: TREASURES },
];
export const PICKABLE = SHELVES.flatMap((s) => s.blocks);
export const FIRST_BAR = [PLANKS, DOOR, GLASS, LANTERN, STAIR, FENCE, FLOWER, BED];

// ---------- shapes ----------
// How each block meets light, feet and fingers, looked up by number because the drawing asks thousands of times.
const cross = new Set([FLOWER, MUSHROOM]);
export const SHAPE = new Uint8Array(COUNT); // 0 nothing, 1 whole cube, 2 crossed pictures, 3 made of boxes, 4 water
export const OPAQUE = new Uint8Array(COUNT), LIGHT = new Float32Array(COUNT);
for (let b = 1; b < COUNT; b++) {
  SHAPE[b] = b === WATER ? 4 : cross.has(b) ? 2 : (b >= FENCE && b <= TABLE) || (b >= BERRY && b <= CHEST_OPEN) || (b >= STAIR && b < RAINBOW) ? 3 : 1;
  OPAQUE[b] = SHAPE[b] === 1 && b !== GLASS ? 1 : 0;
}
LIGHT[LAMP] = 1; LIGHT[LANTERN] = 1; LIGHT[STARLAMP] = 1.1; LIGHT[CRYSTAL] = 0.55;
export const opaque = (b) => OPAQUE[b] === 1;
export const cube = (b) => SHAPE[b] === 1;
// Something you bump into or stand on.
export const solid = (b) => SHAPE[b] === 1 || (SHAPE[b] === 3 && b !== RUG);
// Things that need a floor under them, and go when it goes.
export const needsFloor = (b) => SHAPE[b] === 2 || b === RUG || b === LANTERN || b === TABLE || b === BERRY || b === BUSH || isDoor(b) || isBed(b) || (b >= CHAIR && b < DOOR);
export const canHold = (b) => cube(b) || b === TABLE;
// Fences and doors keep animals in, however well they hop.
export const keepsIn = (b) => b === FENCE || isDoor(b);

const turn = (box, times) => {
  let [x0, y0, z0, x1, y1, z1, ...rest] = box;
  for (let i = 0; i < times; i++) [x0, z0, x1, z1] = [z0, 1 - x1, z1, 1 - x0];
  return [x0, y0, z0, x1, y1, z1, ...rest];
};
// Boxes are [x0, y0, z0, x1, y1, z1, picture on top, on the sides, underneath], drawn for facing 0.
const wood = [43, 43, 43];
const legs = (a, b, top) => [[a, a], [b, a], [a, b], [b, b]].map(([x, z]) => [x, 0, z, x + 0.12, top, z + 0.12, ...wood]);
const PARTS = {
  [LANTERN]: [[0.32, 0, 0.32, 0.68, 0.07, 0.68, 50, 50, 50], [0.36, 0.07, 0.36, 0.64, 0.42, 0.64, 42, 42, 42], [0.32, 0.42, 0.32, 0.68, 0.5, 0.68, 50, 50, 50], [0.44, 0.5, 0.44, 0.56, 0.6, 0.56, 50, 50, 50]],
  [SLAB]: [[0, 0, 0, 1, 0.5, 1, 8, 8, 8]],
  [RUG]: [[0, 0, 0, 1, 0.05, 1, 41, 41, 41]],
  [TABLE]: [[0, 0.86, 0, 1, 1, 1, 8, 43, 43], ...legs(0.08, 0.8, 0.86)],
  [BERRY]: [[0.06, 0, 0.06, 0.94, 0.68, 0.94, 21, 21, 22], [0.2, 0.68, 0.2, 0.8, 0.88, 0.8, 21, 21, 22]],
  [BUSH]: [[0.06, 0, 0.06, 0.94, 0.68, 0.94, 22, 22, 22], [0.2, 0.68, 0.2, 0.8, 0.88, 0.8, 22, 22, 22]],
  [CRYSTAL]: [[0.34, 0, 0.36, 0.66, 0.95, 0.66, 23, 23, 23], [0.1, 0, 0.5, 0.36, 0.55, 0.76, 23, 23, 23], [0.58, 0, 0.14, 0.84, 0.66, 0.4, 23, 23, 23], [0.62, 0, 0.66, 0.82, 0.36, 0.86, 23, 23, 23]],
  [CHEST]: [[0.06, 0, 0.14, 0.94, 0.5, 0.86, 25, 24, 25], [0.04, 0.5, 0.12, 0.96, 0.78, 0.88, 25, 25, 25], [0.42, 0.38, 0.08, 0.58, 0.6, 0.92, 47, 47, 47]],
  [CHEST_OPEN]: [[0.06, 0, 0.14, 0.94, 0.5, 0.86, 47, 24, 25], [0.04, 0.5, 0.74, 0.96, 1, 0.9, 25, 25, 25]],
};
function parts(b) {
  if (PARTS[b]) return PARTS[b];
  if (b >= STAIR && b < CHAIR) {
    const t = b < STONE_STAIR ? 8 : 48;
    return [[0, 0, 0, 1, 0.5, 1, t, t, t], turn([0, 0.5, 0, 1, 1, 0.5, t, t, t], (b - STAIR) % 4)];
  }
  // A chair looks back at whoever put it down.
  if (b >= CHAIR && b < DOOR) return [[0.14, 0.4, 0.14, 0.86, 0.5, 0.86, 41, 43, 43], [0.14, 0.5, 0.14, 0.86, 1, 0.26, ...wood], ...legs(0.14, 0.74, 0.4)].map((p) => turn(p, b - CHAIR));
  if (isDoor(b)) {
    const face = (b - DOOR) & 3, t = (b - DOOR) & 8 ? 33 : 32;
    return [turn(doorOpen(b) ? [0, 0, 0, 0.14, 1, 1, 43, t, 43] : [0, 0, 0.43, 1, 1, 0.57, 43, t, 43], face)];
  }
  if (isBed(b)) {
    const head = (b - BED) & 4, face = (b - BED) & 3;
    return (head
      ? [[0, 0.14, 0, 1, 0.3, 1, 43, 43, 43], [0.03, 0.3, 0.06, 0.97, 0.52, 1, 34, 34, 34], [0.12, 0.52, 0.12, 0.88, 0.64, 0.52, 35, 35, 35], [0, 0, 0, 1, 0.9, 0.08, ...wood]]
      : [[0, 0.14, 0, 1, 0.3, 1, 43, 43, 43], [0.03, 0.3, 0, 0.97, 0.54, 0.95, 34, 34, 34], [0, 0, 0.92, 1, 0.44, 1, ...wood]]).map((p) => turn(p, face));
  }
  return [[0, 0, 0, 1, 1, 1, ...tilesOf(b)]];
}
const MADE = Array.from({ length: COUNT }, (_, b) => (SHAPE[b] === 3 && b !== FENCE ? parts(b) : null));
const joins = (b) => b === FENCE || OPAQUE[b] === 1 || isDoor(b);
const POST = [0.38, 0, 0.38, 0.62, 1, 0.62, ...wood];
// near(dx, dz) says what is beside the block: only a fence looks.
export function boxesOf(b, near) {
  if (b !== FENCE) return MADE[b];
  const out = [POST];
  DIRS.forEach(([dx, dz], i) => {
    if (!joins(near(dx, dz))) return;
    out.push(turn([0.44, 0.68, 0, 0.56, 0.84, 0.38, ...wood], i), turn([0.44, 0.28, 0, 0.56, 0.44, 0.38, ...wood], i));
  });
  return out;
}
const WHOLE = [[0, 0, 0, 1, 1, 1]], NONE = [];
const CLOSED_CHEST = [[0.06, 0, 0.12, 0.94, 0.78, 0.88]];
const BED_BUMP = [[0, 0, 0, 1, 0.5, 1]], CRYSTAL_BUMP = [[0.2, 0, 0.2, 0.8, 0.9, 0.8]], LANTERN_BUMP = [[0.34, 0, 0.34, 0.66, 0.5, 0.66]], TABLE_BUMP = [[0, 0, 0, 1, 1, 1]];
// The boxes she bumps into: simpler than the ones drawn.
export function bumpsOf(b, near) {
  if (SHAPE[b] === 1) return WHOLE;
  if (SHAPE[b] !== 3 || b === RUG || doorOpen(b)) return NONE; // an open door is never in the way
  if (b === FENCE) {
    const out = [[0.38, 0, 0.38, 0.62, 1, 0.62]];
    DIRS.forEach(([dx, dz], i) => { if (joins(near(dx, dz))) out.push(turn([0.42, 0, 0, 0.58, 1, 0.38], i)); });
    return out;
  }
  if (b === CHEST || b === CHEST_OPEN) return CLOSED_CHEST;
  if (isBed(b)) return BED_BUMP;
  if (b === CRYSTAL) return CRYSTAL_BUMP;
  if (b === LANTERN) return LANTERN_BUMP;
  if (b === TABLE) return TABLE_BUMP;
  return MADE[b];
}
// What a finger or the aim dot can touch.
const STEM = [[0.24, 0, 0.24, 0.76, 0.56, 0.76]], FLAT = [[0, 0, 0, 1, 0.08, 1]];
export function touchOf(b, near) {
  if (SHAPE[b] === 1 || SHAPE[b] === 4) return null; // the whole cell
  if (SHAPE[b] === 2) return STEM;
  if (b === RUG) return FLAT;
  if (isDoor(b)) return MADE[b];
  if (b === FENCE) return [[0.3, 0, 0.3, 0.7, 1, 0.7], ...bumpsOf(b, near)];
  return bumpsOf(b, near);
}
