// Hand painting. Paint lives on the points of Dab's own skin, so it has no seams or holes,
// and it stays on when Dab turns or changes pose.
// aPaint: colour already multiplied by how much paint is there (linear light), then that amount.
// aInk: the same for a pattern's second colour, drawn over aPaint inside the pattern's shapes. aKind: which pattern.
import * as THREE from './vendor/three.module.js';
import { COPY, inPrint, printName, printNo } from './prints.js';

export const SIZES = { small: 0.075, medium: 0.13, big: 0.24 };
const UNDO = 15;
const FORMAT = 1;

export function makeBrush(meshes) {
  const layer = (m, name, size) => { m.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * size), size)); return m.geometry.attributes[name]; };
  const paints = meshes.map((m) => layer(m, 'aPaint', 4)), inks = meshes.map((m) => layer(m, 'aInk', 4)), kinds = meshes.map((m) => layer(m, 'aKind', 1));
  // Where each copied spot sits in the pattern it was copied from. Worked out as she rubs, so the paint then goes wherever she goes.
  const lines = meshes.map((m) => layer(m, 'aLine', 2));
  const all = [...paints, ...inks, ...kinds, ...lines];
  // Where every point of skin was before any posing: patterns are measured from here, so they stay put on her.
  meshes.forEach((m) => {
    const rest = new THREE.Matrix4();
    for (let o = m; o && o.userData.skin !== 'body' && (o === m || o.parent); o = o.parent) { o.updateMatrix(); rest.premultiply(o.matrix); }
    const pos = m.geometry.attributes.position, at = new Float32Array(pos.count * 2), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(rest); at[i * 2] = v.x; at[i * 2 + 1] = v.y; }
    m.geometry.setAttribute('aRest', new THREE.BufferAttribute(at, 2));
  });
  const history = [];
  const snapshot = () => all.map((l) => l.array.slice());
  const touch = () => all.forEach((l) => { l.needsUpdate = true; });
  const colour = new THREE.Color(), second = new THREE.Color(), nm = new THREE.Matrix3(), sphere = new THREE.Sphere(), p = new THREE.Vector3(), n = new THREE.Vector3();
  // Where the skin is in the room right now. Worked out once per pose, so a long stroke stays quick.
  const placed = meshes.map(() => null);
  function inRoom(which) {
    const m = meshes[which], was = placed[which];
    if (was && was.matrix.equals(m.matrixWorld)) return was;
    const pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal;
    const now = was || { matrix: new THREE.Matrix4(), at: new Float32Array(pos.count * 3), out: new Float32Array(pos.count * 3) };
    now.matrix.copy(m.matrixWorld);
    nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).toArray(now.at, i * 3);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize().toArray(now.out, i * 3);
    }
    return (placed[which] = now);
  }
  // Calls fn(which, point, strength) for the skin under a round dab, on the side facing the eye.
  function under(at, radius, eye, fn) {
    let hits = 0;
    meshes.forEach((m, which) => {
      const geo = m.geometry;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      sphere.copy(geo.boundingSphere).applyMatrix4(m.matrixWorld);
      if (sphere.center.distanceTo(at) > sphere.radius + radius) return;
      const skin = inRoom(which), a = skin.at, o = skin.out, r2 = radius * radius;
      let hit = false;
      for (let i = 0, k = 0; k < a.length; i++, k += 3) {
        const dx = a[k] - at.x, dy = a[k + 1] - at.y, dz = a[k + 2] - at.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r2) continue;
        if (eye) {
          const ex = eye.x - a[k], ey = eye.y - a[k + 1], ez = eye.z - a[k + 2];
          if ((o[k] * ex + o[k + 1] * ey + o[k + 2] * ez) / Math.hypot(ex, ey, ez) < -0.2) continue;
        }
        fn(which, i, Math.min(1, (radius - Math.sqrt(d2)) / (radius * 0.3)));
        hit = true;
        hits++;
      }
      if (hit) for (const l of [paints, inks, kinds, lines]) l[which].needsUpdate = true;
    });
    return hits;
  }
  const lay = (data, o, c, s) => {
    data[o] = c.r * s + data[o] * (1 - s);
    data[o + 1] = c.g * s + data[o + 1] * (1 - s);
    data[o + 2] = c.b * s + data[o + 2] * (1 - s);
    data[o + 3] = s + data[o + 3] * (1 - s);
  };
  const wash = (data, o, s) => { for (let k = 0; k < 4; k++) data[o + k] *= 1 - s; };
  // A pattern's second colour. Two different patterns never mix on one point: the stronger one stays.
  function ink(which, i, s, kind) {
    const data = inks[which].array, o = i * 4, kinded = kinds[which].array;
    if (kinded[i] !== kind) {
      if (s < 0.5 && data[o + 3] > 0.02) { wash(data, o, s); return; }
      kinded[i] = kind;
      data[o] = data[o + 1] = data[o + 2] = data[o + 3] = 0;
    }
    lay(data, o, second, s);
  }

  // meet(point) says where a point in the room meets the wall behind, in the wall pattern's own units.
  function line(which, i, meet) {
    const a = inRoom(which).at, rest = meshes[which].geometry.attributes.aRest.array;
    const [u, v] = meet ? meet(p.fromArray(a, i * 3)) : [rest[i * 2], rest[i * 2 + 1]];
    lines[which].array[i * 2] = u; lines[which].array[i * 2 + 1] = v;
  }

  const brush = {
    // Lines copied patterns up again, for paint that came back from a save.
    lineUp(meet) { meshes.forEach((m, w) => { m.updateWorldMatrix(true, false); kinds[w].array.forEach((k, i) => { if (k > COPY) line(w, i, meet); }); lines[w].needsUpdate = true; }); },
    // Call once before each stroke, fill or clear.
    begin() { history.push(snapshot()); if (history.length > UNDO) history.shift(); },
    // A round dab of paint at a point in the room. Only the side facing the eye takes paint.
    stamp(at, radius, hex, eye) {
      colour.set(hex);
      return under(at, radius, eye, (which, i, s) => { lay(paints[which].array, i * 4, colour, s); wash(inks[which].array, i * 4, s); });
    },
    // A pattern over whatever paint is already there.
    print(at, radius, hex, pat, eye) {
      second.set(hex);
      const kind = printNo(pat);
      return under(at, radius, eye, (which, i, s) => ink(which, i, s, kind));
    },
    // The magic sponge: a surface's own paint, lined up with the surface.
    copy(at, radius, look, eye, meet) {
      colour.set(look.c1);
      second.set(look.c2);
      const kind = printNo(look.pat);
      return under(at, radius, eye, (which, i, s) => {
        lay(paints[which].array, i * 4, colour, s);
        if (kind) { ink(which, i, s, kind + COPY); line(which, i, meet); } else wash(inks[which].array, i * 4, s);
      });
    },
    // Swirls the wet paint under the finger together.
    smudge(at, radius, eye) {
      const mean = [paints, inks].map(() => [0, 0, 0, 0]);
      let total = 0;
      under(at, radius, eye, (which, i, s) => { total += s; for (let k = 0; k < 4; k++) { mean[0][k] += paints[which].array[i * 4 + k] * s; mean[1][k] += inks[which].array[i * 4 + k] * s; } });
      if (!total) return 0;
      return under(at, radius, eye, (which, i, s) => {
        const t = s * 0.3;
        for (let k = 0; k < 4; k++) paints[which].array[i * 4 + k] += (mean[0][k] / total - paints[which].array[i * 4 + k]) * t;
        wash(inks[which].array, i * 4, t * 0.6);
      });
    },
    fill(hex) {
      colour.set(hex);
      brush.begin();
      for (const l of paints) for (let o = 0; o < l.array.length; o += 4) l.array.set([colour.r, colour.g, colour.b, 1], o);
      for (const l of [...inks, ...kinds, ...lines]) l.array.fill(0);
      touch();
    },
    clear() {
      if (brush.empty()) return false;
      brush.begin();
      brush.wipe();
      return true;
    },
    // Clean skin and nothing to undo.
    wipe() { for (const l of all) l.array.fill(0); touch(); },
    forget() { history.length = 0; },
    undo() {
      const last = history.pop();
      if (!last) return false;
      all.forEach((l, i) => l.array.set(last[i]));
      touch();
      return true;
    },
    canUndo: () => history.length > 0,
    empty: () => [...paints, ...inks].every((l) => { for (let o = 3; o < l.array.length; o += 4) if (l.array[o] > 0) return false; return true; }),
    // The pattern on most of her, and the color on most of her, or null.
    mostly() {
      const count = {}; let all = 0;
      kinds.forEach((l, w) => l.array.forEach((k, i) => { all++; if (k && inks[w].array[i * 4 + 3] > 0.3) { const n = printName(k); count[n] = (count[n] || 0) + 1; } }));
      const best = Object.entries(count).sort((a, c) => c[1] - a[1])[0];
      return best && best[1] > all * 0.2 ? best[0] : null;
    },
    mainColor() {
      const count = {}; let all = 0;
      for (const l of paints) for (let o = 0; o < l.array.length; o += 20) { all++; const a = l.array[o + 3]; if (a > 0.5) { const c = '#' + colour.setRGB(...[0, 1, 2].map((k) => Math.round(l.array[o + k] / a * 12) / 12)).getHexString(); count[c] = (count[c] || 0) + 1; } }
      const best = Object.entries(count).sort((a, c) => c[1] - a[1])[0];
      return best && best[1] > all * 0.15 ? best[0] : null;
    },
    // The paint under a tap or a seeker's look: { a: how much, c: its colour } or null for bare skin.
    // On a pattern it also says which one (print), and wall: is where that spot meets the wall behind her.
    sample(hit, wall) {
      const which = meshes.indexOf(hit.object);
      if (which < 0) return null;
      const three = [hit.face.a, hit.face.b, hit.face.c], sum = [0, 0, 0, 0], over = [0, 0, 0, 0], rest = [0, 0], own = [0, 0];
      const at = hit.object.geometry.attributes.aRest.array;
      for (const i of three) {
        for (let k = 0; k < 4; k++) { sum[k] += paints[which].array[i * 4 + k] / 3; over[k] += inks[which].array[i * 4 + k] / 3; }
        rest[0] += at[i * 2] / 3; rest[1] += at[i * 2 + 1] / 3;
        own[0] += lines[which].array[i * 2] / 3; own[1] += lines[which].array[i * 2 + 1] / 3;
      }
      const kind = kinds[which].array[hit.face.c], hex = (c) => '#' + colour.setRGB(c[0] / c[3], c[1] / c[3], c[2] / c[3]).getHexString();
      const plain = sum[3] < 0.02 ? null : { a: Math.min(1, sum[3]), c: hex(sum) };
      if (over[3] < 0.3 || !kind) return plain;
      const c2 = hex(over), spot = kind > COPY ? wall || own : rest, on = inPrint(kind, spot[0], spot[1]) > 0;
      const print = { pat: printName(kind), c1: plain && plain.a > 0.5 ? plain.c : null, c2 };
      // c is null where her base coat shows between the shapes.
      return { a: Math.min(1, Math.max(over[3], sum[3])), c: on ? c2 : plain ? plain.c : null, print };
    },
    // Her paint as a short piece of text, and back. Sixteen steps a colour, and runs of the same paint count once.
    save() {
      const bytes = [];
      let run = 0, last = '';
      const flush = () => { if (run) { bytes.push(run, ...last.split(',').map(Number)); run = 0; } };
      const q = (v) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 15);
      meshes.forEach((m, w) => {
        const a = paints[w].array, b = inks[w].array, k = kinds[w].array;
        for (let i = 0; i < k.length; i++) {
          const o = i * 4, inked = b[o + 3] > 0.03;
          const now = `${q(a[o]) << 4 | q(a[o + 1])},${q(a[o + 2]) << 4 | q(a[o + 3])},${inked ? q(b[o]) << 4 | q(b[o + 1]) : 0},${inked ? q(b[o + 2]) << 4 | q(b[o + 3]) : 0},${inked ? k[i] : 0}`;
          if (now !== last || run === 255) { flush(); last = now; }
          run++;
        }
      });
      flush();
      let text = '';
      for (let i = 0; i < bytes.length; i += 3000) text += String.fromCharCode(...bytes.slice(i, i + 3000));
      return `${FORMAT}:${kinds.reduce((sum, l) => sum + l.array.length, 0)}:${btoa(text)}`;
    },
    load(saved) {
      try {
        const [format, count, body] = String(saved).split(':');
        if (Number(format) !== FORMAT || Number(count) !== kinds.reduce((sum, l) => sum + l.array.length, 0)) return false;
        const text = atob(body), out = all.map((l) => new Float32Array(l.array.length));
        const un = (v) => (v / 15) ** 2, W = meshes.length;
        let w = 0, i = 0;
        for (let b = 0; b + 5 < text.length; b += 6) {
          const c = [0, 1, 2, 3, 4, 5].map((k) => text.charCodeAt(b + k));
          for (let r = 0; r < c[0]; r++) {
            while (w < W && i >= kinds[w].array.length) { w++; i = 0; }
            if (w >= W) return false;
            out[w].set([un(c[1] >> 4), un(c[1] & 15), un(c[2] >> 4), un(c[2] & 15)], i * 4);
            out[W + w].set([un(c[3] >> 4), un(c[3] & 15), un(c[4] >> 4), un(c[4] & 15)], i * 4);
            out[2 * W + w][i] = c[5] % 16;
            i++;
          }
        }
        if (w !== W - 1 || i !== kinds[w].array.length) return false;
        all.slice(0, 3 * W).forEach((l, k) => l.array.set(out[k]));
        touch();
        return true;
      } catch (e) { return false; }
    },
  };
  return brush;
}

// The colour of a surface's paint at one spot: u and v repeat, and v runs upward.
export function texel(data, width, height, u, v) {
  const x = Math.min(width - 1, Math.floor((u - Math.floor(u)) * width));
  const y = Math.min(height - 1, Math.floor((1 - (v - Math.floor(v))) * height));
  const o = (y * width + x) * 4;
  return '#' + [0, 1, 2].map((k) => data[o + k].toString(16).padStart(2, '0')).join('');
}
