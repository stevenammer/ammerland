// Models the pup once, on this computer, and writes her skin as numbers: overlay/nova/pup-mesh.js.
// Run after changing her shape: node scripts/bake-pup.mjs
import { writeFileSync } from 'node:fs';
import { ball, limb, skin } from './pup-sdf.mjs';
import { NAMES } from '../overlay/nova/bones.js';

const both = (make) => [make(1, 'L'), make(-1, 'R')].flat();
const body = [
  ball('hips', [0, 0.62, -0.34], [0.235, 0.225, 0.27], 0.2),
  ball('chest', [0, 0.61, 0.0], [0.225, 0.215, 0.27], 0.22),
  ball('chest', [0, 0.63, 0.2], [0.235, 0.245, 0.2], 0.2),
  limb('neck', [0, 0.74, 0.22], [0, 1.02, 0.32], 0.2, 0.19, 0.2),
  ...both((s, n) => [
    limb('arm' + n, [0.16 * s, 0.56, 0.2], [0.18 * s, 0.31, 0.19], 0.125, 0.1, 0.14),
    limb('fore' + n, [0.18 * s, 0.31, 0.19], [0.18 * s, 0.1, 0.2], 0.1, 0.092, 0.06),
    ball('paw' + n, [0.18 * s, 0.075, 0.245], [0.112, 0.078, 0.135], 0.07),
    ball('paw' + n, [0.122 * s, 0.062, 0.335], 0.05, 0.035), ball('paw' + n, [0.18 * s, 0.066, 0.352], 0.052, 0.035), ball('paw' + n, [0.238 * s, 0.062, 0.335], 0.05, 0.035),
    ball('leg' + n, [0.165 * s, 0.48, -0.36], [0.14, 0.2, 0.18], 0.14),
    limb('shin' + n, [0.19 * s, 0.32, -0.33], [0.19 * s, 0.1, -0.4], 0.1, 0.085, 0.08),
    ball('foot' + n, [0.19 * s, 0.072, -0.35], [0.105, 0.075, 0.145], 0.07),
    ball('foot' + n, [0.135 * s, 0.06, -0.24], 0.047, 0.035), ball('foot' + n, [0.19 * s, 0.063, -0.226], 0.049, 0.035), ball('foot' + n, [0.245 * s, 0.06, -0.24], 0.047, 0.035),
  ]),
  limb('tail1', [0, 0.74, -0.5], [0, 0.95, -0.72], 0.075, 0.095, 0.1),
  limb('tail2', [0, 0.95, -0.72], [0, 1.14, -0.76], 0.095, 0.115, 0.06),
  limb('tail3', [0, 1.14, -0.76], [0, 1.3, -0.67], 0.115, 0.05, 0.06),
];
const head = [
  ball('head', [0, 1.35, 0.36], [0.375, 0.335, 0.335], 0.1),
  ball('head', [0, 1.2, 0.42], [0.35, 0.215, 0.28], 0.16),
  ...both((s) => [ball('head', [0.075 * s, 1.165, 0.7], [0.105, 0.085, 0.125], 0.07)]),
  ball('head', [0, 1.215, 0.68], [0.1, 0.085, 0.16], 0.1),
  ball('head', [0, 1.33, 0.56], [0.11, 0.13, 0.12], 0.14),
];
const jaw = [ball('jaw', [0, 1.092, 0.62], [0.115, 0.05, 0.165], 0.05), ball('jaw', [0, 1.075, 0.7], [0.08, 0.045, 0.085], 0.05)];
// Ears are thin and hang from the top corners of her head.
const ear = (s, n) => {
  const a = ball('ear' + n, [0.355 * s, 1.5, 0.315], [0.15, 0.075, 0.13], 0.1), b = ball(`ear${n}2`, [0.475 * s, 1.27, 0.335], [0.062, 0.23, 0.155], 0.12);
  a.tilt = -0.6 * s; b.tilt = 0.16 * s; a.stiff = b.stiff = 9;
  return [a, b];
};
const parts = [skin(body, 0.036, NAMES), skin(head, 0.034, NAMES), skin(jaw, 0.024, NAMES), skin(ear(1, 'L'), 0.03, NAMES), skin(ear(-1, 'R'), 0.03, NAMES)];

const count = parts.reduce((s, p) => s + p.pos.length / 3, 0);
const pos = new Int16Array(count * 3), nor = new Int8Array(count * 3), who = new Uint8Array(count * 4), much = new Uint8Array(count * 4), part = new Uint8Array(count), index = [];
let at = 0;
parts.forEach((p, n) => {
  p.pos.forEach((v, i) => { pos[at * 3 + i] = Math.round(v * 16000); });
  p.nor.forEach((v, i) => { nor[at * 3 + i] = Math.round(v * 127); });
  who.set(p.who, at * 4);
  for (let v = 0; v < p.pos.length / 3; v++) {
    const w = [0, 1, 2, 3].map((i) => Math.round(p.much[v * 4 + i] * 255));
    w[0] += 255 - w.reduce((a, b) => a + b);
    much.set(w, (at + v) * 4);
  }
  part.fill(n, at, at + p.pos.length / 3);
  for (const i of p.index) index.push(i + at);
  at += p.pos.length / 3;
});
const pack = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
writeFileSync(new URL('../overlay/nova/pup-mesh.js', import.meta.url),
  `// Made by scripts/bake-pup.mjs. Change her shape there, not here.\nexport const MESH = ${JSON.stringify({ count, pos: pack(pos), nor: pack(nor), who: pack(who), much: pack(much), part: pack(part), index: pack(new Uint16Array(index)) })};\n`);
console.log(`${count} corners, ${index.length / 3} faces`);
