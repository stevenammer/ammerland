// Six levels. x runs -5..5, z runs -3.4 (back wall) to 3.4 (front), floor at y 0.
import { L } from './kit.js';

const WHITE = L('#fdf6ec');

function shell(b, floor, back, left, right) {
  // A toy-box base and trim, so each room reads as a little stage with depth.
  const trim = L('#fff4dc'), base = L('#8d5a3b'), lip = L('#b87945');
  b.box(10.7, 0.55, 7.5, 0, -0.69, 0, base, { r: 0.2, cast: false });
  b.box(10.85, 0.14, 7.65, 0, -0.45, 0, lip, { r: 0.06, cast: false });
  b.box(10.5, 0.2, 0.46, 0, 5.28, -3.55, trim, { r: 0.08, cast: false });
  for (const x of [-5.05, 5.05]) b.box(0.46, 0.2, 7.0, x, 5.28, -0.05, trim, { r: 0.08, cast: false });
  b.box(10.0, 0.22, 0.08, 0, 0.11, -3.38, trim, { r: 0.03, cast: false });
  for (const x of [-4.88, 4.88]) b.box(0.08, 0.22, 6.7, x, 0.11, -0.05, trim, { r: 0.03, cast: false });
  b.box(10.4, 0.4, 7.2, 0, -0.2, 0, floor, { r: 0.06, cast: false });
  b.box(10.4, 5.2, 0.3, 0, 2.6, -3.55, back, { r: 0.04, cast: false });
  b.box(0.3, 5.2, 6.9, -5.05, 2.6, -0.05, left, { r: 0.04, cast: false });
  b.box(0.3, 5.2, 6.9, 5.05, 2.6, -0.05, right, { r: 0.04, cast: false });
}

function window_(b, x, y, sky, frame) {
  b.box(2.3, 1.9, 0.06, x, y, -3.37, sky, { glow: true, cast: false });
  for (const dy of [-0.98, 0.98]) b.box(2.55, 0.17, 0.18, x, y + dy, -3.33, frame);
  for (const dx of [-1.2, 0, 1.2]) b.box(0.15, 1.95, 0.14, x + dx, y, -3.33, frame);
  b.box(2.7, 0.14, 0.4, x, y - 1.08, -3.24, frame);
}

function plant(b, x, z, pot, leaf, s = 1) {
  b.cyl(0.38 * s, 0.27 * s, 0.6 * s, x, 0.3 * s, z, pot);
  b.cyl(0.43 * s, 0.43 * s, 0.12 * s, x, 0.62 * s, z, pot);
  for (const [dx, dy, dz, r] of [[0, 1.25, 0, 0.55], [-0.36, 0.95, 0.1, 0.36], [0.38, 1.0, 0.05, 0.38], [0.08, 1.72, 0, 0.34]]) {
    b.ball(r * s, x + dx * s, dy * s, z + dz * s, leaf);
  }
  b.shadow(1.5 * s, 1.3 * s, x, z);
}

function pantry(b) {
  const tiles = L('#f2e3c6', '#e7d2ab', 'checks'), dots = L('#fdf6ec', '#35b7b0', 'dots'), red = L('#e8484f', '#fdf6ec', 'dots');
  const wood = L('#c98b55', '#b87945', 'stripes'), dark = L('#8d5a3b'), pasta = L('#ffd257', '#ff9330', 'stripes'), flour = L('#fdf6ec', '#e8484f', 'dots');
  const blue = L('#3f86e8', '#d8f2ff', 'dots'), pink = L('#ff6fae', '#fdf6ec', 'dots'), green = L('#62bb47', '#fdf6ec', 'dots'), plain = L('#fdf6ec'), silver = L('#cfd8e3');
  shell(b, tiles, dots, red, L('#ffd257', '#fff4c2', 'stripes'));
  window_(b, 1.2, 3.55, L('#bfe8ff', '#ffffff', 'waves'), plain);
  // Shelves of tins and jars
  for (const [x, y, w] of [[-2.9, 3.0, 3.6], [-2.9, 4.2, 3.6], [3.8, 2.4, 2.0]]) {
    b.box(w, 0.14, 0.7, x, y, -3.05, wood);
    [blue, pink, green, red, blue].slice(0, Math.floor(w / 0.66)).forEach((c, i) => {
      b.cyl(0.25, 0.25, 0.6, x - w / 2 + 0.38 + i * 0.68, y + 0.38, -3.02, c);
      b.cyl(0.27, 0.27, 0.1, x - w / 2 + 0.38 + i * 0.68, y + 0.72, -3.02, silver);
    });
  }
  // The giant cookie jar
  b.cyl(0.95, 0.82, 1.7, -2.6, 0.85, -2.2, red, { seg: 30 });
  const lid = b.cyl(0.7, 1.0, 0.3, -2.6, 1.85, -2.2, red, { seg: 30, moves: true });
  const knob = b.ball(0.22, -2.6, 2.12, -2.2, plain, { moves: true });
  b.shadow(2.9, 2.3, -2.6, -2.2);
  // Two tall pasta boxes
  for (const [x, turn] of [[0.1, 0.12], [1.9, -0.15]]) {
    b.box(1.0, 2.3, 0.6, x, 1.15, -2.75, pasta, { rot: [0, turn, 0] });
    b.box(0.72, 0.6, 0.04, x, 1.5, -2.42, plain, { rot: [0, turn, 0], cast: false });
    for (const [dx, dy, tilt] of [[-0.16, 0.08, 0.5], [0.17, 0.1, 2.4], [0, -0.14, 4.2]]) b.torus(0.11, 0.05, x + dx, 1.5 + dy, -2.37, pasta, { arc: Math.PI * 1.3, rot: [0, turn, tilt] });
    b.shadow(1.8, 1.4, x, -2.7);
  }
  // Open flour bin
  b.cyl(0.78, 0.66, 1.0, 3.5, 0.5, -0.9, blue, { seg: 26 });
  b.torus(0.79, 0.08, 3.5, 1.0, -0.9, silver, { rot: [Math.PI / 2, 0, 0] });
  b.ball(0.7, 3.5, 0.98, -0.9, flour, { scale: [1, 0.32, 1] });
  b.shadow(2.4, 2.0, 3.5, -0.9);
  // Cereal boxes, a stool and a sack
  for (const [x, z, c, turn] of [[-4.1, -0.3, green, 0.5], [-3.6, 0.7, pink, 0.2]]) {
    b.box(0.85, 1.25, 0.45, x, 0.63, z, c, { rot: [0, turn, 0] });
    b.shadow(1.5, 1.0, x, z);
  }
  // A flour sack, tied at the neck, with a heart patch
  const burlap = L('#f2e3c6', '#e7d2ab', 'checks');
  b.ball(0.68, 4.2, 0.55, 0.9, burlap, { scale: [1, 0.95, 0.9] });
  b.cone(0.3, 0.42, 4.2, 1.33, 0.9, burlap, { rot: [Math.PI, 0, 0] });
  b.torus(0.17, 0.06, 4.2, 1.18, 0.9, red, { rot: [Math.PI / 2, 0, 0] });
  b.disc(0.2, 4.2, 0.68, 1.53, red);
  b.shadow(2.0, 1.7, 4.2, 0.9);
  b.box(4.2, 0.04, 2.3, -0.3, 0.025, 0.9, L('#35b7b0', '#bdeee4', 'dots'), { r: 0.015, cast: false });
  // A swinging ladle and pan, and steam from the kettle
  // A hanging lamp that swings (M87).
  const cord = b.box(0.05, 1.0, 0.05, -0.9, 4.9, -1.4, dark, { moves: true, cast: false });
  const shade = b.cone(0.5, 0.5, -0.9, 4.25, -1.4, L('#35b7b0'), { moves: true, cast: false });
  const bulb = b.ball(0.17, -0.9, 3.98, -1.4, L('#fff2a8'), { glow: true, moves: true });
  b.animate((t) => { const s = Math.sin(t * 1.4) * 0.22; cord.position.x = -0.9 + s * 0.5; cord.rotation.z = s * 0.9; shade.position.x = -0.9 + s; shade.rotation.z = s * 0.7; bulb.position.x = -0.9 + s * 1.2; });
  b.box(2.6, 0.1, 0.1, 3.6, 4.6, -3.25, dark);
  [[2.9, pink], [3.6, silver], [4.3, green]].forEach(([x, c], i) => {
    const stick = b.box(0.08, 0.6, 0.06, x, 4.27, -3.15, silver, { moves: true });
    const cup = b.ball(0.24, x, 3.9, -3.15, c, { moves: true, scale: [1, 1, 0.45] });
    b.animate((t) => { const s = Math.sin(t * 1.7 + i * 1.3) * 0.08; stick.position.x = x + s * 0.5; cup.position.x = x + s; });
  });
  b.ball(0.42, -0.9, 0.42, -2.2, L('#e8484f'), { scale: [1, 0.85, 1] });
  b.ball(0.09, -0.9, 0.83, -2.2, dark);
  b.torus(0.33, 0.045, -0.9, 0.7, -2.2, dark, { arc: Math.PI });
  b.cyl(0.07, 0.11, 0.5, -0.45, 0.62, -2.2, silver, { rot: [0, 0, -0.9] });
  b.shadow(1.4, 1.1, -0.9, -2.2);
  const steam = [0, 1, 2].map(() => b.ball(0.12, -0.2, 1, -2.2, plain, { moves: true, glow: true }));
  b.animate((t) => steam.forEach((m, i) => { const k = (t * 0.45 + i / 3) % 1; m.position.set(-0.22 + Math.sin(k * 6) * 0.15, 0.85 + k * 1.1, -2.2); m.scale.setScalar(Math.sin(k * Math.PI)); }));
  // Startled: the lid hops.
  b.event((k) => { const hop = k < 1 ? Math.abs(Math.sin(k * Math.PI * 4)) * 0.45 * (1 - k) : 0; lid.position.y = 1.85 + hop; knob.position.y = 2.12 + hop; lid.rotation.z = hop * 0.5; });
}

function studio(b) {
  const wall = L('#fdf6ec', '#ff8fc4', 'dots'), blueWall = L('#9fdcff', '#d8f2ff', 'stripes'), yellow = L('#ffd257'), red = L('#e8484f');
  const blue = L('#3f86e8'), tarp = L('#3f86e8', '#e8f4ff', 'dots'), wood = L('#c98b55', '#b87945', 'stripes'), dark = L('#8d5a3b');
  const leaf = L('#3fae5a', '#8ed24f', 'waves'), purple = L('#8a63d2'), pink = L('#ff6fae'), green = L('#62bb47');
  shell(b, wood, wall, blueWall, L('#ffd257', '#fff4c2', 'checks'));
  window_(b, -0.2, 3.1, L('#bfe8ff', '#ffffff', 'waves'), WHITE);
  // Paint splats
  [[-3.9, 3.9, 0.42, red], [-3.3, 3.45, 0.2, yellow], [-1.9, 4.3, 0.26, blue], [2.0, 4.1, 0.36, green], [2.6, 3.6, 0.17, purple], [4.3, 3.5, 0.3, pink]].forEach(([x, y, r, c]) => {
    b.disc(r, x, y, -3.385, c);
    for (let i = 0; i < 5; i++) b.disc(r * 0.24, x + Math.cos(i * 1.4) * r * 1.3, y + Math.sin(i * 1.4) * r * 1.3, -3.38, c);
  });
  b.box(5.2, 0.05, 3.2, -0.3, 0.03, 0.55, tarp, { r: 0.02, cast: false });
  // Easels with big canvases
  for (const [x, z, turn, canvas] of [[-2.7, -2.2, 0.2, L('#ff6fae', '#ffd1e4', 'stripes')], [2.3, -2.1, -0.2, L('#35b7b0', '#bdeee4', 'waves')]]) {
    b.box(1.9, 1.75, 0.14, x, 1.9, z, canvas, { rot: [-0.08, turn, 0] });
    b.box(2.1, 0.12, 0.35, x, 0.98, z + 0.12, dark, { rot: [0, turn, 0] });
    for (const dx of [-0.75, 0.75]) b.box(0.12, 2.0, 0.12, x + dx, 0.95, z + 0.05 - dx * turn, dark, { rot: [0, 0, dx * 0.14] });
    b.box(0.12, 2.6, 0.12, x, 1.3, z - 0.35, dark, { rot: [0.2, 0, 0] });
    b.shadow(2.6, 1.4, x, z);
  }
  // Shelf of jars and brushes
  b.box(2.4, 0.14, 0.6, 3.6, 2.45, -3.1, dark);
  [[2.75, red], [3.3, yellow], [3.85, blue], [4.45, green]].forEach(([x, c], i) => {
    b.cyl(0.19, 0.19, 0.42, x, 2.73, -3.05, c);
    b.cyl(0.04, 0.04, 0.55, x + 0.05, 3.1, -3.05, wood, { rot: [0, 0, (i - 1.5) * 0.14] });
  });
  // Paint pots
  [[3.4, 0.2, 0.55, red], [4.2, 0.8, 0.45, yellow], [3.5, 1.3, 0.34, purple]].forEach(([x, z, r, c]) => {
    b.cyl(r, r * 0.85, r * 1.5, x, r * 0.75, z, c);
    b.torus(r, 0.05, x, r * 1.5, z, WHITE, { rot: [Math.PI / 2, 0, 0] });
    b.shadow(r * 3, r * 2.6, x, z);
  });
  // Work table and stool
  b.box(2.2, 0.18, 1.1, 0.1, 0.95, -2.5, wood);
  for (const x of [-0.85, 1.05]) b.box(0.14, 0.9, 0.9, x, 0.45, -2.5, dark);
  b.ball(0.24, -0.4, 1.28, -2.45, pink); b.cyl(0.16, 0.2, 0.5, 0.45, 1.29, -2.55, blue);
  b.cyl(0.5, 0.5, 0.18, -3.4, 0.75, 0.9, pink);
  b.cyl(0.1, 0.34, 0.7, -3.4, 0.35, 0.9, dark);
  b.shadow(1.4, 1.2, -3.4, 0.9);
  plant(b, -4.3, -0.9, L('#ff9330'), leaf, 1.2);
  // A hanging mobile that always turns, and paper planes that swoop when something stirs.
  const bits = [red, blue, yellow, green].map((c, i) => b.ball(0.16, -3.0, 4.35, -2.6, c, { moves: true, cast: false, scale: [1, 1, 0.5] }));
  b.animate((t) => bits.forEach((m, i) => { const a = t * 0.8 + i * Math.PI / 2; m.position.set(-3.0 + Math.cos(a) * 0.7, 4.35 + Math.sin(t * 2 + i) * 0.08, -2.6 + Math.sin(a) * 0.4); }));
  const planes = [0, 1, 2].map((i) => { const m = b.cone(0.3, 0.9, -12, 4, -1, i % 2 ? L('#ff6fae') : WHITE, { seg: 3, moves: true, cast: false, rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.25] }); return m; });
  b.event((k) => planes.forEach((m, i) => { m.position.set(k > 0 && k < 1 ? -6.5 + k * 13 - i * 1.3 + 1.3 : -30, 3.4 + i * 0.5 + Math.sin(k * 9 + i) * 0.35, -0.5 - i * 0.6); }));
}

function market(b) {
  const cobble = L('#b9b3c9', '#cfcadc', 'dots'), sky = L('#8fd3ff'), brick = L('#d97b5c', '#c4664a', 'checks'), wood = L('#c98b55', '#a86f3c', 'stripes');
  const red = L('#e8484f', '#fdf6ec', 'stripes'), blue = L('#3f86e8', '#fdf6ec', 'stripes'), orange = L('#ff9330'), stem = L('#2f9a52');
  const leafy = L('#62bb47', '#2f9a52', 'waves'), yellow = L('#ffd257'), brown = L('#8d5a3b'), apple = L('#e8484f');
  shell(b, cobble, sky, brick, L('#62bb47', '#7fd25c', 'stripes'));
  // Two stalls
  for (const [x, awning, goods] of [[-2.7, red, [apple, orange]], [2.0, blue, [yellow, leafy]]]) {
    b.box(3.0, 1.0, 1.0, x, 0.5, -2.7, wood);
    for (const dx of [-1.4, 1.4]) b.box(0.14, 2.9, 0.14, x + dx, 1.45, -3.15, brown);
    b.box(3.3, 0.14, 1.5, x, 3.0, -2.75, awning, { rot: [0.35, 0, 0] });
    for (let i = 0; i < 7; i++) b.cone(0.23, 0.34, x - 1.41 + i * 0.47, 2.55, -2.08, awning, { seg: 8, rot: [Math.PI, 0, 0], scale: [1, 1, 0.3] });
    b.box(2.9, 1.3, 0.1, x, 1.7, -3.34, awning, { cast: false });
    for (let i = 0; i < 9; i++) b.ball(0.21, x - 1.2 + i * 0.3, 1.17 + (i % 2) * 0.1, -2.5, goods[i % 3 ? 0 : 1]);
    b.shadow(3.8, 2.0, x, -2.6);
  }
  // Pumpkins
  [[-0.4, -0.9, 0.55], [0.35, -0.5, 0.4], [-1.05, -0.45, 0.34]].forEach(([x, z, r]) => {
    b.ball(r, x, r * 0.8, z, orange, { scale: [1.15, 0.85, 1.1] });
    b.cyl(0.06, 0.09, 0.22, x, r * 1.55, z, stem);
    b.shadow(r * 3.4, r * 2.8, x, z);
  });
  // Crates of greens
  for (const [x, z, turn] of [[3.6, 0.1, -0.3], [-3.6, 0.3, 0.3]]) {
    b.box(1.4, 0.7, 1.0, x, 0.35, z, wood, { rot: [0, turn, 0] });
    for (let i = 0; i < 6; i++) b.ball(0.3, x - 0.42 + (i % 3) * 0.42, 0.82, z - 0.2 + (i > 2 ? 0.4 : 0), leafy);
    b.shadow(2.2, 1.6, x, z);
  }
  // Sunflowers
  [[-4.5, -1.4, 2.2], [-4.2, -0.8, 1.6], [4.5, -1.5, 2.4], [4.3, -0.9, 1.7], [0.0, -2.9, 2.5]].forEach(([x, z, h]) => {
    b.cyl(0.06, 0.08, h, x, h / 2, z, stem);
    for (let p = 0; p < 9; p++) b.ball(0.17, x + Math.cos(p * 0.7) * 0.32, h + Math.sin(p * 0.7) * 0.32, z, yellow, { scale: [1, 1, 0.4] });
    b.ball(0.23, x, h, z + 0.06, brown, { scale: [1, 1, 0.5] });
  });
  // Barrel
  b.cyl(0.55, 0.55, 1.1, 1.9, 0.55, 1.3, brown, { seg: 18 });
  for (const y of [0.2, 0.9]) b.torus(0.56, 0.05, 1.9, y, 1.3, yellow, { rot: [Math.PI / 2, 0, 0] });
  b.shadow(1.8, 1.5, 1.9, 1.3);
  // Flapping banner
  const flags = [apple, yellow, leafy, L('#3f86e8'), L('#ff6fae'), L('#8a63d2')];
  for (let i = 0; i < 13; i++) {
    const flag = b.cone(0.22, 0.46, -4.5 + i * 0.75, 4.5 - Math.sin((i / 12) * Math.PI) * 0.4, -3.1, flags[i % 6], { seg: 3, rot: [Math.PI, 0, 0], scale: [1, 1, 0.25], cast: false, moves: true });
    b.animate((t) => { flag.rotation.z = Math.sin(t * 4 + i * 0.7) * 0.22; });
  }
  // Butterflies, and a big festival banner that sweeps past now and then.
  for (const [x, y, c, s] of [[-1.2, 2.3, L('#ff6fae'), 0], [1.1, 3.6, L('#ffd257'), 2], [3.9, 2.0, L('#8a63d2'), 4]]) {
    const wings = [-1, 1].map((d) => b.disc(0.16, x, y, -2.2, c, { moves: true }));
    b.animate((t) => wings.forEach((w, i) => { const d = i ? 1 : -1; w.position.set(x + Math.sin(t * 0.9 + s) * 0.9 + d * 0.1, y + Math.sin(t * 2.3 + s) * 0.3, -2.2); w.scale.x = 0.35 + Math.abs(Math.sin(t * 11 + s)) * 0.65; }));
  }
  const banner = b.box(3.2, 1.5, 0.08, -30, 2.3, 2.2, L('#ff6fae', '#fdf6ec', 'stars'), { moves: true, cast: false });
  b.event((k) => { banner.position.x = k > 0 && k < 1 ? -7 + k * 14 : -30; banner.rotation.z = Math.sin(k * 14) * 0.08; });
}

function train(b) {
  const floor = L('#8d5a3b', '#7a4a30', 'checks'), cream = L('#fff0cf'), end = L('#2fa7a0', '#63c9c2', 'stripes');
  const seat = L('#2fa7a0', '#9fe3dc', 'checks'), maroon = L('#a93a5a', '#c4546f', 'stripes'), silver = L('#cfd8e3'), case1 = L('#c98b55', '#a86f3c', 'stripes');
  const case2 = L('#3f86e8', '#fdf6ec', 'stars'), warn = L('#ffd257', '#3a3350', 'stripes'), dark = L('#5a4a6a'), red = L('#e8484f');
  shell(b, floor, cream, warn, end);
  // Windows with fields rushing by
  for (const x of [-2.6, 1.0]) {
    b.box(2.4, 1.5, 0.05, x, 2.55, -3.38, L('#aee6ff'), { glow: true, cast: false });
    b.box(2.4, 0.55, 0.05, x, 2.07, -3.35, L('#7fd25c', '#62bb47', 'waves'), { glow: true, cast: false });
    for (let i = 0; i < 3; i++) {
      const tree = b.ball(0.2, x, 2.5, -3.32, L('#2f9a52'), { scale: [1, 1.3, 0.15], cast: false, moves: true });
      b.animate((t) => { tree.position.x = x + 1.0 - ((t * 1.3 + i * 0.7) % 2.0); });
    }
    for (const y of [1.76, 3.34]) b.box(2.65, 0.16, 0.16, x, y, -3.32, silver);
    for (const dx of [-1.25, 1.25]) {
      b.box(0.16, 1.7, 0.16, x + dx, 2.55, -3.32, silver);
      b.box(0.34, 1.75, 0.16, x + dx * 0.92, 2.5, -3.2, maroon, { r: 0.07 });
    }
  }
  // Seats
  for (const x of [-3.4, -1.0, 1.4]) {
    b.box(1.8, 0.5, 1.1, x, 0.5, -2.6, seat, { r: 0.2 });
    b.box(1.8, 1.25, 0.4, x, 1.1, -3.1, seat, { r: 0.18 });
    b.box(1.6, 0.3, 0.8, x, 0.12, -2.65, dark);
    b.shadow(2.4, 1.7, x, -2.6);
  }
  // Luggage rack and cases
  b.box(7.4, 0.09, 0.75, -0.8, 3.75, -3.0, silver);
  [[-3.8, 0.95, case1], [-2.6, 0.7, case2], [-0.4, 1.1, case1], [1.6, 0.8, L('#e8484f')]].forEach(([x, w, c]) => {
    b.box(w, 0.55, 0.6, x, 4.07, -2.98, c, { r: 0.1 });
    b.torus(0.14, 0.035, x, 4.35, -2.95, dark, { arc: Math.PI });
  });
  // Door
  b.box(1.5, 3.1, 0.12, 3.75, 1.55, -3.34, red);
  b.disc(0.42, 3.75, 2.35, -3.27, L('#aee6ff'), { glow: true });
  for (const dx of [-0.9, 0.9]) b.box(0.24, 3.2, 0.2, 3.75 + dx, 1.6, -3.3, warn);
  b.ball(0.09, 3.25, 1.45, -3.22, silver);
  // Poles and straps
  for (const x of [-2.2, 2.6]) b.cyl(0.08, 0.08, 4.4, x, 2.2, -1.0, silver, { seg: 12 });
  b.box(8.6, 0.09, 0.09, 0, 4.45, -1.0, silver);
  for (const x of [-3.6, -0.9, 0.3, 1.5, 3.8]) {
    const strap = b.box(0.07, 0.55, 0.05, x, 4.15, -1.0, maroon, { moves: true });
    const loop = b.torus(0.17, 0.05, x, 3.72, -1.0, yellowLook, { moves: true });
    let jolt = 0;
    b.animate((t) => { const s = Math.sin(t * 2.2) * 0.07 + Math.sin(jolt * 25) * Math.sin(jolt * Math.PI) * 0.4; strap.position.x = x + s * 0.5; loop.position.x = x + s; });
    b.event((k) => { jolt = k < 1 ? k : 0; });
  }
  // A bouncing bag on the rack.
  const bag = b.ball(0.33, 3.0, 4.13, -2.95, L('#ff6fae', '#fdf6ec', 'dots'), { moves: true, scale: [1.2, 0.95, 0.9] });
  b.animate((t) => { bag.position.y = 4.13 + Math.abs(Math.sin(t * 4.4)) * 0.05; });
  b.event((k) => { bag.rotation.z = Math.sin(k * 30) * Math.sin(k * Math.PI) * 0.4; });
  // Luggage on the floor, aisle runner
  b.box(5.6, 0.04, 1.6, -0.4, 0.025, 0.9, maroon, { r: 0.015, cast: false });
  b.box(1.1, 1.15, 0.6, 3.9, 0.6, -0.2, case1, { rot: [0, -0.4, 0], r: 0.14 });
  b.box(0.9, 0.7, 0.55, 3.3, 0.35, 0.7, case2, { rot: [0, 0.3, 0], r: 0.12 });
  b.shadow(2.4, 2.0, 3.7, 0.2);
  b.box(1.0, 1.0, 1.0, -3.9, 0.5, 0.1, L('#8a63d2', '#b79bea', 'dots'), { rot: [0, 0.4, 0], r: 0.2 });
  b.shadow(1.8, 1.6, -3.9, 0.1);
}

function theater(b) {
  const carpet = L('#6b3fa0', '#7d4fb5', 'dots'), wall = L('#6658a8'), side = L('#7260b0', '#8573c4', 'stripes'), gold = L('#ffc23c');
  const seat = L('#c22f45'), popcorn = L('#e8484f', '#fdf6ec', 'stripes'), posterA = L('#8a63d2', '#35d0e0', 'checks'), posterB = L('#35d0e0', '#8a63d2', 'stars');
  const corn = L('#ffe58a'), curtain = L('#a3203a', '#c22f45', 'stripes'), dark = L('#2e2848');
  shell(b, carpet, wall, side, side);
  // Screen with a little show on it
  b.box(4.6, 2.3, 0.08, -0.2, 2.9, -3.36, L('#eef6ff'), { glow: true, cast: false });
  const sun = b.disc(0.34, -1.4, 3.2, -3.3, L('#ffd257'), { glow: true, moves: true });
  // A cartoon on the screen: hills, and a whale that leaps.
  for (const [x, r] of [[-1.6, 0.6], [0.0, 0.85], [1.3, 0.55]]) b.disc(r, x, 1.85, -3.3, L('#62bb47'), { glow: true, seg: 30 });
  const whale = b.ball(0.34, 0.8, 2.6, -3.27, L('#3f86e8'), { glow: true, moves: true, scale: [1.5, 0.9, 0.2] });
  const tail = b.cone(0.2, 0.32, 1.35, 2.6, -3.27, L('#3f86e8'), { glow: true, moves: true, rot: [0, 0, Math.PI / 2], scale: [1, 1, 0.2] });
  const eyeball = b.ball(0.06, 0.58, 2.66, -3.2, L('#2e2848'), { glow: true, moves: true });
  b.animate((t) => { const up = Math.abs(Math.sin(t * 1.1)) * 0.65; whale.position.y = 2.35 + up; tail.position.y = 2.45 + up; eyeball.position.y = 2.41 + up; });
  b.box(4.6, 0.6, 0.03, -0.2, 2.05, -3.31, L('#9fdcff', '#eef6ff', 'waves'), { glow: true, cast: false });
  b.animate((t) => { sun.position.x = -2.0 + ((t * 0.25) % 3.6); });
  for (const x of [-2.9, 2.5]) for (let i = 0; i < 3; i++) b.cyl(0.14, 0.19, 3.4, x + (i - 1) * 0.21, 2.6, -3.2, curtain, { seg: 10 });
  for (const y of [1.65, 4.18]) b.box(4.9, 0.14, 0.16, -0.2, y, -3.3, gold);
  // Posters
  for (const [x, c] of [[-4.0, posterA], [3.75, posterB]]) {
    b.box(1.35, 1.85, 0.06, x, 2.7, -3.37, gold);
    b.box(1.15, 1.65, 0.06, x, 2.7, -3.33, c, { cast: false });
  }
  // Seats: a back row and a front row with an aisle
  for (const [z, xs] of [[-1.9, [-3.2, -1.9, -0.6, 0.7]], [0.35, [-3.2, -1.9, 0.7]]]) {
    for (const x of xs) {
      b.box(1.0, 0.32, 0.85, x, 0.55, z, seat, { r: 0.14 });
      b.box(1.0, 1.05, 0.28, x, 1.0, z + 0.42, seat, { r: 0.13 });
      b.box(1.02, 0.09, 0.32, x, 1.56, z + 0.42, gold, { r: 0.04 });
      for (const dx of [-0.57, 0.57]) b.box(0.14, 0.75, 0.85, x + dx, 0.45, z, dark);
      b.shadow(1.6, 1.3, x, z);
    }
  }
  // Popcorn machine and snack counter
  b.box(1.35, 1.15, 0.95, 3.6, 0.58, -1.5, popcorn);
  b.box(1.2, 0.9, 0.8, 3.6, 1.62, -1.5, L('#cdeeff'), { r: 0.1 });
  for (let i = 0; i < 14; i++) b.ball(0.13, 3.15 + (i % 5) * 0.22, 1.35 + Math.floor(i / 5) * 0.17, -1.08, corn);
  b.box(1.5, 0.2, 1.05, 3.6, 2.17, -1.5, popcorn);
  b.shadow(2.3, 1.8, 3.6, -1.5);
  b.box(1.7, 1.0, 0.9, 3.7, 0.5, 1.3, L('#ffc23c', '#ffdb7d', 'stripes'), { rot: [0, -0.3, 0] });
  b.cyl(0.2, 0.14, 0.55, 3.4, 1.28, 1.35, popcorn);
  b.cyl(0.14, 0.11, 0.45, 4.0, 1.23, 1.2, L('#35d0e0'));
  b.shadow(2.4, 1.6, 3.7, 1.3);
  // Aisle lights
  for (let i = 0; i < 6; i++) {
    const dot = b.ball(0.09, -4.4 + i * 1.75, 0.07, 2.6, L('#ffe27a'), { glow: true, moves: true });
    b.animate((t) => dot.scale.setScalar(1 + Math.max(0, Math.sin(t * 3 - i)) * 0.5));
  }
  // Popping corn, a sweeping projector beam of dust, and the screen that flashes.
  const pops = Array.from({ length: 6 }, (_, i) => b.ball(0.1, 3.3 + i * 0.12, 1.7, -1.05, corn, { moves: true }));
  b.animate((t) => pops.forEach((m, i) => { const k = (t * 1.1 + i * 0.29) % 1; m.position.y = 1.35 + Math.sin(k * Math.PI) * 0.75; m.position.x = 3.25 + i * 0.12 + (k - 0.5) * 0.2; }));
  const stars = [0, 1, 2].map((i) => b.cone(0.3, 0.1, -30, 3, -3.25, L('#ffd257'), { seg: 5, glow: true, moves: true, cast: false, rot: [Math.PI / 2, 0, 0] }));
  b.event((k) => stars.forEach((m, i) => { m.position.x = k > 0 && k < 1 ? -1.6 + i * 1.4 : -30; m.scale.setScalar(Math.sin(k * Math.PI) * 1.6 + 0.01); m.rotation.y = k * 8; }));
}

function lab(b) {
  const rock = L('#4a3f5c', '#574a6c', 'checks'), wall = L('#5b4a72', '#6b5885', 'waves'), metal = L('#aab4c8', '#c7cfdd', 'stripes');
  const hazard = L('#e8484f', '#3a3350', 'stripes'), tank = L('#35d0e0', '#d5faff', 'dots'), white = L('#f4f1fa'), lava = L('#ff7a1f', '#ffd23f', 'waves');
  const yellow = L('#ffd257'), green = L('#8ee53f'), dark = L('#3a3350');
  shell(b, rock, wall, L('#4a3f5c', '#5b4a72', 'checks'), white);
  // Lava window
  const glow = b.box(3.4, 1.7, 0.06, -0.3, 2.75, -3.37, lava, { glow: true, cast: false, moves: true });
  b.animate((t) => { glow.material.color.setScalar(0.86 + Math.sin(t * 1.8) * 0.14); });
  for (const y of [1.84, 3.66]) b.box(3.75, 0.18, 0.18, -0.3, y, -3.3, metal);
  for (const x of [-2.1, -0.3, 1.5]) b.box(0.16, 1.9, 0.18, x, 2.75, -3.3, metal);
  for (let i = 0; i < 5; i++) {
    const drop = b.ball(0.13, -1.7 + i * 0.7, 2.0, -3.3, yellow, { glow: true, moves: true });
    b.animate((t) => { const k = (t * 0.45 + i * 0.37) % 1; drop.position.y = 2.0 + k * 1.3; drop.scale.setScalar(Math.sin(k * Math.PI)); });
  }
  b.box(4.6, 0.55, 0.12, -0.3, 1.35, -3.34, hazard);
  // Sample tanks
  for (const [x, z, h] of [[-3.9, -2.4, 2.6], [-2.7, -2.7, 1.9], [2.4, -2.5, 2.3]]) {
    b.cyl(0.55, 0.55, h, x, h / 2 + 0.2, z, tank);
    for (const y of [0.12, h + 0.3]) b.cyl(0.66, 0.66, 0.24, x, y, z, metal);
    b.ball(0.3, x, h + 0.42, z, tank);
    b.shadow(1.9, 1.6, x, z);
  }
  // Cabinets
  b.box(1.5, 2.1, 0.9, 4.0, 1.05, -2.9, white);
  for (const x of [3.85, 4.15]) b.ball(0.08, x, 1.2, -2.4, dark);
  b.box(0.05, 1.9, 0.03, 4.0, 1.05, -2.44, metal, { cast: false });
  b.shadow(2.2, 1.6, 4.0, -2.9);
  // Metal walkway and lava pools
  b.box(7.2, 0.12, 1.5, -0.2, 0.06, 0.1, metal, { r: 0.04, cast: false });
  for (const [x, z, r] of [[-2.9, 1.9, 0.75], [1.6, 2.1, 0.6]]) {
    b.cyl(r, r, 0.05, x, 0.03, z, lava, { seg: 30, cast: false, glow: true, scale: [1.3, 1, 0.8] });
    b.torus(r, 0.1, x, 0.07, z, dark, { rot: [Math.PI / 2, 0, 0], scale: [1.3, 0.8, 1] });
  }
  // Rocks, barrel, control desk
  [[3.9, 1.6, 0.55], [4.4, 0.9, 0.35], [-4.4, 0.9, 0.5]].forEach(([x, z, r]) => { b.ball(r, x, r * 0.6, z, rock, { scale: [1.2, 0.85, 1] }); b.shadow(r * 3.4, r * 2.8, x, z); });
  b.cyl(0.48, 0.48, 0.95, -3.7, 0.55, -0.7, L('#ffd257', '#3a3350', 'stripes'));
  b.shadow(1.6, 1.3, -3.7, -0.7);
  b.box(2.0, 0.85, 0.7, 0.2, 0.43, -2.6, metal);
  b.box(2.1, 0.12, 0.85, 0.2, 0.93, -2.55, dark);
  [[-0.5, green], [0.0, yellow], [0.5, L('#e8484f')], [0.95, tank]].forEach(([x, c], i) => {
    const lamp = b.ball(0.11, x, 1.03, -2.45, c, { glow: true, moves: true });
    b.animate((t) => lamp.scale.setScalar(Math.sin(t * 3 + i * 1.7) > 0 ? 1.25 : 0.85));
  });
  // Bubbles in the tanks, and lava that jumps out of the pools.
  for (const [x, z, h] of [[-3.9, -1.82, 2.6], [2.4, -1.92, 2.3]]) {
    const bubbles = [0, 1, 2].map(() => b.ball(0.09, x, 1, z, white, { moves: true, glow: true }));
    b.animate((t) => bubbles.forEach((m, i) => { const k = (t * 0.5 + i / 3) % 1; m.position.set(x + Math.sin(k * 9 + i) * 0.18, 0.4 + k * (h - 0.3), z); m.scale.setScalar(0.5 + k * 0.7); }));
  }
  const spurts = [-2.9, 1.6, -2.6, 1.9].map((x, i) => b.ball(0.2, x, -3, i % 2 ? 2.1 : 1.9, yellow, { moves: true, glow: true }));
  b.event((k) => spurts.forEach((m, i) => { const p = Math.max(0, Math.min(1, k * 1.6 - i * 0.2)); m.position.y = p > 0 && p < 1 ? Math.sin(p * Math.PI) * (1.2 + (i % 2) * 0.5) : -3; }));
}

// Bedtime: a bunk bed, a blanket fort, books in rainbow order and a train of toy blocks.
function fort(b) {
  const floor = L('#c98b55', '#b87945', 'stripes'), wall = L('#7f9be8', '#a9bdf5', 'stars'), left = L('#a9bdf5', '#c9d6fb', 'stripes'), right = L('#f6b7d2', '#fbd3e3', 'dots');
  const quilt = L('#ff9ac4', '#fdf6ec', 'checks'), sheet = L('#ffd257', '#fff4c2', 'dots'), blanket = L('#35b7b0', '#bdeee4', 'stars'), wood = L('#8d5a3b'), cream = L('#fdf6ec');
  const purple = L('#8a63d2', '#b79bea', 'waves'), red = L('#e8484f'), blue = L('#3f86e8'), green = L('#62bb47'), yellow = L('#ffd257'), orange = L('#ff9330');
  shell(b, floor, wall, left, right);
  // Night window with a moon
  window_(b, 0.5, 3.6, L('#2f3f8f', '#4a5cb5', 'dots'), cream);
  const moon = b.disc(0.36, 0.95, 3.85, -3.33, L('#fff2a8'), { glow: true, moves: true });
  b.animate((t) => { moon.position.y = 3.82 + Math.sin(t * 0.5) * 0.06; });
  // Bunk bed along the back left corner
  for (const x of [-4.6, -1.9]) for (const z of [-3.1, -1.7]) b.box(0.18, 3.6, 0.18, x, 1.8, z, wood);
  for (const [y, c] of [[0.75, quilt], [2.45, sheet]]) {
    b.box(2.8, 0.22, 1.5, -3.25, y - 0.2, -2.4, wood);
    b.box(2.6, 0.34, 1.4, -3.25, y + 0.06, -2.4, c, { r: 0.14 });
    b.box(0.7, 0.26, 1.0, -4.15, y + 0.34, -2.45, cream, { r: 0.12 });
  }
  for (let i = 0; i < 5; i++) b.box(0.5, 0.08, 0.08, -1.62, 0.5 + i * 0.5, -1.72, wood);
  for (const x of [-1.84, -1.4]) b.box(0.08, 2.9, 0.08, x, 1.45, -1.68, wood);
  b.shadow(3.6, 2.4, -3.25, -2.3);
  // The blanket fort: a tent held up by two poles
  b.box(1.75, 0.07, 1.7, 2.35, 1.15, -1.75, blanket, { rot: [0, 0, 0.92], r: 0.03 });
  b.box(1.75, 0.07, 1.7, 3.42, 1.15, -1.75, blanket, { rot: [0, 0, -0.92], r: 0.03 });
  b.cyl(0.05, 0.05, 2.1, 2.885, 1.8, -2.6, wood, { rot: [Math.PI / 2, 0, 0] });
  for (const z of [-2.7, -0.95]) b.ball(0.12, 2.885, 1.86, z, yellow);
  b.box(1.7, 0.16, 1.4, 2.885, 0.1, -1.75, purple, { r: 0.07 });
  b.ball(0.3, 2.6, 0.38, -2.0, red, { scale: [1.3, 0.8, 0.8] });
  b.shadow(3.2, 2.6, 2.885, -1.7);
  // String of lights over the fort
  for (let i = 0; i < 9; i++) {
    const lamp = b.ball(0.09, 1.0 + i * 0.47, 2.75 - Math.sin(i / 8 * Math.PI) * 0.35, -3.2, [yellow, orange, green, blue, red][i % 5], { glow: true, moves: true });
    b.animate((t) => lamp.scale.setScalar(0.85 + Math.max(0, Math.sin(t * 2 + i * 1.3)) * 0.5));
  }
  // Books in rainbow order
  b.box(1.9, 0.1, 0.5, -0.3, 1.0, -3.1, wood); b.box(1.9, 0.1, 0.5, -0.3, 1.95, -3.1, wood); b.box(1.9, 0.1, 0.5, -0.3, 0.06, -3.1, wood);
  for (const x of [-1.25, 0.65]) b.box(0.1, 2.0, 0.5, x, 1.0, -3.1, wood);
  for (const [y, shift] of [[0.42, 0], [1.38, 3]]) for (let i = 0; i < 9; i++) b.box(0.17, 0.62 + ((i * 7) % 3) * 0.06, 0.36, -1.08 + i * 0.195, y + ((i * 7) % 3) * 0.03, -3.08, [red, orange, yellow, green, blue, purple][(i + shift) % 6], { r: 0.03 });
  b.shadow(2.6, 1.3, -0.3, -2.95);
  // Rug, giant teddy, toy blocks and a drum
  b.disc(1.75, -0.6, 0.02, 0.7, purple, { rot: [-Math.PI / 2, 0, 0], scale: [1.35, 0.85, 1] });
  const fur = L('#c98b55'), tummy = L('#f2e3c6');
  b.ball(0.62, 4.0, 0.62, 0.7, fur); b.ball(0.42, 4.0, 1.42, 0.72, fur); b.ball(0.38, 3.95, 0.6, 1.06, tummy, { scale: [1, 1, 0.6] });
  for (const d of [-1, 1]) { b.ball(0.16, 4.0 + d * 0.32, 1.78, 0.7, fur); b.ball(0.2, 4.0 + d * 0.58, 0.8, 0.95, fur, { scale: [0.9, 1.5, 0.9] }); b.ball(0.23, 4.0 + d * 0.36, 0.2, 1.2, fur); b.ball(0.05, 4.0 + d * 0.13, 1.5, 1.11, L('#2b1c48')); }
  b.ball(0.14, 4.0, 1.36, 1.09, tummy); b.shadow(2.4, 2.1, 4.0, 0.8);
  [[-4.0, 0.4, 0.3, red], [-3.3, 0.4, 0.75, blue], [-3.7, 1.2, 0.5, yellow]].forEach(([x, y, z, c], i) => b.box(0.8, 0.8, 0.8, x, y, z, i === 1 ? L('#3f86e8', '#d8f2ff', 'dots') : i ? L('#ffd257', '#ff9330', 'stripes') : L('#e8484f', '#fdf6ec', 'checks'), { rot: [0, 0.3 * (i - 1), 0], r: 0.1 }));
  b.shadow(2.4, 1.8, -3.65, 0.5);
  b.cyl(0.5, 0.5, 0.7, 1.9, 0.35, 1.7, L('#e8484f', '#ffd257', 'stripes'), { seg: 26 }); b.cyl(0.53, 0.53, 0.08, 1.9, 0.72, 1.7, cream, { seg: 26 }); b.shadow(1.6, 1.3, 1.9, 1.7);
  // A mobile of paper stars that turns, and a toy rocket that whizzes by.
  const bits = [yellow, L('#ff9ac4'), green, blue].map((c) => b.cone(0.22, 0.07, 0, 4.4, -1, c, { seg: 5, moves: true, cast: false, rot: [Math.PI / 2, 0, 0] }));
  b.animate((t) => bits.forEach((m, i) => { const a = t * 0.6 + i * Math.PI / 2; m.position.set(-0.6 + Math.cos(a) * 0.9, 4.35 + Math.sin(t * 1.5 + i) * 0.1, -1.6 + Math.sin(a) * 0.5); m.rotation.y = a; }));
  const rocket = b.cone(0.28, 1.0, -30, 3, 0, red, { moves: true, cast: false, rot: [0, 0, -Math.PI / 2] }), flame = b.ball(0.2, -30, 3, 0, orange, { glow: true, moves: true, scale: [1.6, 0.8, 0.8] });
  b.event((k) => { const x = k > 0 && k < 1 ? -7 + k * 14 : -30; rocket.position.set(x, 3.1 + Math.sin(k * 8) * 0.5, 0.2); flame.position.set(x - 0.7, rocket.position.y, 0.2); });
}

// Under the sea: coral to climb, a treasure chest, a clam that yawns and fish that never stop.
function cove(b) {
  const sand = L('#f2dca6', '#e9cc8b', 'waves'), water = L('#2f8fc4', '#46a8d8', 'waves'), left = L('#2a7fb5', '#3a95c8', 'dots'), right = L('#35a7b8', '#54c1cc', 'waves');
  const pink = L('#ff7fa8', '#ffb3c9', 'dots'), orange = L('#ff9330', '#ffc58a', 'stripes'), purple = L('#8a63d2', '#b79bea', 'dots'), kelp = L('#2f9a52', '#62bb47', 'stripes'), rock = L('#6f7fa8', '#8595bd', 'dots');
  const wood = L('#a86f3c', '#8d5a3b', 'stripes'), gold = L('#ffc93c'), pearl = L('#fdf6ec'), shellPink = L('#ffc2d6', '#ff9ac4', 'stripes'), star = L('#ff9330', '#ffd257', 'dots');
  shell(b, sand, water, left, right);
  // A round ship window with the surface shining in
  b.disc(1.0, 0.7, 3.5, -3.37, L('#9fe3f5', '#d8f7ff', 'waves'), { glow: true });
  b.torus(1.03, 0.14, 0.7, 3.5, -3.33, gold);
  for (let i = 0; i < 8; i++) b.ball(0.07, 0.7 + Math.cos(i * Math.PI / 4) * 1.03, 3.5 + Math.sin(i * Math.PI / 4) * 1.03, -3.2, pearl);
  // Coral trees
  for (const [x, z, c, s] of [[-3.9, -2.5, pink, 1.25], [-2.5, -2.9, orange, 0.9], [4.1, -2.6, purple, 1.2]]) {
    b.cyl(0.16 * s, 0.24 * s, 1.5 * s, x, 0.75 * s, z, c);
    for (const [dx, h, tilt] of [[-0.42, 1.5, 0.65], [0.42, 1.3, -0.7], [-0.2, 2.0, 0.25], [0.22, 2.1, -0.28]]) { b.cyl(0.1 * s, 0.14 * s, 1.0 * s, x + dx * s, h * s, z, c, { rot: [0, 0, tilt] }); b.ball(0.17 * s, x + (dx + Math.sin(-tilt) * 0.5) * s, (h + Math.cos(tilt) * 0.5) * s, z, c); }
    b.shadow(2.2 * s, 1.6 * s, x, z);
  }
  // Treasure chest
  b.box(1.7, 0.85, 1.0, 1.9, 0.43, -2.4, wood, { r: 0.06 });
  const lid = b.cyl(0.5, 0.5, 1.7, 1.9, 0.98, -2.62, wood, { rot: [0, 0, Math.PI / 2], moves: true, seg: 24 });
  for (const x of [1.25, 2.55]) b.box(0.14, 0.9, 1.05, x, 0.44, -2.38, gold, { r: 0.04 });
  for (let i = 0; i < 12; i++) b.ball(0.13, 1.25 + (i % 6) * 0.26, 0.9 + (i > 5 ? 0.09 : 0), -2.1 + (i > 5 ? 0.14 : 0), i % 4 === 1 ? L('#e8484f') : i % 4 === 3 ? L('#35d0e0') : gold);
  b.shadow(2.6, 1.9, 1.9, -2.3);
  // Kelp that sways
  for (const [x, z, h] of [[-1.3, -3.1, 3.4], [-0.8, -2.8, 2.6], [3.1, -3.1, 3.2], [-4.6, -1.0, 2.8], [-4.4, -0.5, 2.1]]) {
    const n = Math.round(h / 0.5);
    for (let i = 0; i < n; i++) { const leaf = b.ball(0.2, x, 0.3 + i * 0.5, z, kelp, { scale: [0.75, 1.5, 0.35], moves: true }); b.animate((t) => { leaf.position.x = x + Math.sin(t * 1.1 + i * 0.6 + z) * 0.05 * i; leaf.rotation.z = Math.sin(t * 1.1 + i * 0.6 + z) * 0.2; }); }
  }
  // A giant clam with a pearl
  b.ball(0.95, -2.9, 0.3, 0.6, shellPink, { scale: [1.1, 0.42, 0.85] });
  const top = b.ball(0.95, -2.9, 0.95, 0.22, shellPink, { scale: [1.1, 0.4, 0.8], rot: [-0.75, 0, 0], moves: true });
  b.ball(0.27, -2.85, 0.78, 0.75, pearl); b.shadow(2.9, 2.2, -2.9, 0.6);
  // Rocks, a starfish, a sandcastle
  [[3.9, 0.9, 0.7], [4.4, 1.6, 0.45], [3.3, 1.5, 0.35]].forEach(([x, z, r]) => { b.ball(r, x, r * 0.6, z, rock, { scale: [1.2, 0.95, 1] }); b.shadow(r * 3.4, r * 2.8, x, z); });
  for (let i = 0; i < 5; i++) b.cone(0.17, 0.5, 3.85 + Math.sin(i * 1.2566) * 0.3, 1.32, 0.9 - Math.cos(i * 1.2566) * 0.3, star, { rot: [-Math.cos(i * 1.2566) * 1.57, 0, -Math.sin(i * 1.2566) * 1.57], seg: 10 });
  const castle = L('#e0b86a', '#d2a653', 'checks');
  b.box(1.5, 0.75, 1.1, 0.2, 0.38, -0.3, castle, { r: 0.05 });
  for (const [x, z] of [[-0.5, -0.75], [0.9, -0.75], [-0.5, 0.2], [0.9, 0.2]]) { b.cyl(0.27, 0.31, 1.15, x, 0.57, z, castle, { seg: 18 }); b.cone(0.34, 0.45, x, 1.37, z, L('#e8484f', '#fdf6ec', 'stripes'), { seg: 18 }); }
  b.shadow(2.9, 2.4, 0.2, -0.3);
  // Fish going round, bubbles going up
  [[2.9, -2.9, L('#ff9330', '#fdf6ec', 'stripes'), 0], [3.7, -2.7, L('#ffd257', '#3f86e8', 'stripes'), 2.4], [2.2, -2.5, pink, 4.2]].forEach(([y, z, c, s]) => {
    const body = b.ball(0.26, 0, y, z, c, { moves: true, scale: [1.35, 0.9, 0.5] }), tail = b.cone(0.2, 0.3, 0, y, z, c, { moves: true, seg: 4, scale: [1, 1, 0.35] });
    b.animate((t) => { const a = t * 0.32 + s, d = Math.cos(a) > 0 ? 1 : -1; body.position.set(Math.sin(a) * 3.9, y + Math.sin(t * 1.4 + s) * 0.14, z); tail.position.set(body.position.x - d * 0.42, body.position.y, z); tail.rotation.set(0, Math.sin(t * 9 + s) * 0.5, -d * Math.PI / 2); });
  });
  const bubbles = Array.from({ length: 9 }, (_, i) => b.ball(0.06 + (i % 3) * 0.035, 0, 1, 0, L('#d8f7ff'), { glow: true, moves: true, cast: false }));
  b.animate((t) => bubbles.forEach((m, i) => { const k = (t * 0.16 + i * 0.37) % 1; m.position.set(-4.2 + ((i * 2.9) % 8.4) + Math.sin(k * 12 + i) * 0.12, 0.2 + k * 4.4, -2.4 + (i % 4) * 1.1); }));
  // Startled: the clam snaps, the chest lid hops, and a big striped fish swims right through.
  const fish = b.ball(0.7, -30, 2, 2, L('#3f86e8', '#ffd257', 'stripes'), { moves: true, scale: [1.5, 0.95, 0.5], cast: false }), fin = b.cone(0.5, 0.8, -30, 2, 2, L('#ffd257'), { moves: true, seg: 4, scale: [1, 1, 0.3], cast: false, rot: [0, 0, -Math.PI / 2] });
  b.event((k) => { const x = k > 0 && k < 1 ? -8 + k * 16 : -30; fish.position.set(x, 3.3 + Math.sin(k * 9) * 0.35, 1.2); fin.position.set(x - 1.2, fish.position.y, 1.2); const snap = k < 1 ? Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) : 0; top.rotation.x = -0.75 + snap * 0.6; lid.position.y = 0.98 + snap * 0.3; });
}

const yellowLook = L('#ffd257');

export const ROOMS = [
  { id: 'pantry', name: 'Polka Dot Pantry', build: pantry, startle: 'The jars are rattling!', flash: '#fff2b0', shake: 0.05, sky: ['#bfe8ff', '#ffe3ef'], intro: 'Dots on everything. Pick a jar!',
    colors: ['#fdf6ec', '#35b7b0', '#e8484f', '#ffd257', '#ff9330', '#3f86e8', '#c98b55', '#ff6fae', '#62bb47', '#f2e3c6', '#8d5a3b', '#cfd8e3'] },
  { id: 'studio', name: 'Art Studio', build: studio, startle: 'Paper planes! Do not sneeze.', flash: '#ffd1e4', shake: 0, sky: ['#ffe3b0', '#ff9ac4'], intro: 'Paint splats everywhere. Become one!',
    colors: ['#fdf6ec', '#ff8fc4', '#9fdcff', '#ffd257', '#3f86e8', '#c98b55', '#e8484f', '#35b7b0', '#3fae5a', '#8a63d2', '#ff6fae', '#62bb47'] },
  { id: 'market', name: 'Market', build: market, startle: 'Here comes the parade banner!', flash: '#ffe58a', shake: 0, sky: ['#aee6ff', '#ffd59a'], intro: 'Stripes, pumpkins and sunflowers. Pick one!',
    colors: ['#b9b3c9', '#8fd3ff', '#d97b5c', '#62bb47', '#e8484f', '#3f86e8', '#ff9330', '#ffd257', '#2f9a52', '#c98b55', '#8d5a3b', '#fdf6ec'] },
  { id: 'train', name: 'Train', build: train, startle: 'Bumpy track! Hold on!', flash: '#ffffff', shake: 0.14, sky: ['#ffd9a0', '#63c9c2'], intro: 'Sit very still. The train will wobble.',
    colors: ['#fff0cf', '#2fa7a0', '#9fe3dc', '#a93a5a', '#ffd257', '#3a3350', '#c98b55', '#3f86e8', '#e8484f', '#8d5a3b', '#cfd8e3', '#8a63d2'] },
  { id: 'theater', name: 'Movie Night', build: theater, startle: 'Screen flash! Everybody look!', flash: '#ffffff', shake: 0, sky: ['#8a6ad0', '#2a1c52'], intro: 'Lights low. Squish into the velvet.',
    colors: ['#6658a8', '#6b3fa0', '#7260b0', '#c22f45', '#ffc23c', '#8a63d2', '#35d0e0', '#e8484f', '#fdf6ec', '#eef6ff', '#2e2848', '#a3203a'] },
  { id: 'lab', name: 'Lava Lab', build: lab, startle: 'The lava is bubbling up!', flash: '#ff9330', shake: 0.07, sky: ['#ffab5e', '#4a2a6a'], intro: 'Warm rocks, bubbly tanks. Super sneaky level!',
    colors: ['#4a3f5c', '#ff9330', '#5b4a72', '#aab4c8', '#e8484f', '#3a3350', '#35d0e0', '#d5faff', '#f4f1fa', '#ff7a1f', '#ffd23f', '#8ee53f'] },
  // Bonus rooms, opened with stars. level: how hard, on the scale of the six above.
  { id: 'fort', name: 'Blanket Fort', bonus: true, level: 2, stars: 4, build: fort, startle: 'Whoosh! Toy rocket!', flash: '#ffd1e4', shake: 0, sky: ['#5a6fd0', '#f6b7d2'], intro: 'Bedtime! Snuggle up and disappear.',
    colors: ['#7f9be8', '#a9bdf5', '#f6b7d2', '#ff9ac4', '#fdf6ec', '#ffd257', '#35b7b0', '#c98b55', '#8a63d2', '#e8484f', '#3f86e8', '#8d5a3b'] },
  { id: 'cove', name: 'Coral Cove', bonus: true, level: 3, stars: 9, build: cove, startle: 'Big fish coming through!', flash: '#bfeaff', shake: 0.04, sky: ['#7fd8f0', '#1f6fa8'], intro: 'Under the sea! Be coral. Be sand. Be a fish.',
    colors: ['#2f8fc4', '#f2dca6', '#ff7fa8', '#ff9330', '#8a63d2', '#2f9a52', '#6f7fa8', '#a86f3c', '#ffc93c', '#fdf6ec', '#35a7b8', '#e8484f'] },
];
