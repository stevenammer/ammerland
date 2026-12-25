// Dab: an original paint-loving chameleon. Hoot: a friendly owl in round glasses.
import * as THREE from './vendor/three.module.js';
import { makeTexture, L } from './kit.js';
import { makeBrush } from './brush.js';
import { PRINT_GLSL } from './prints.js';
import { dressUp } from './gear.js';

const solid = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
const basic = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });
const ball = (r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};

// A soft bright edge, so a seeker stands out from the busy room. Never used on Dab's paint.
function rimmed(root) {
  root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !m.isMeshLambertMaterial || m.transparent || m.userData.rim) return;
    m.userData.rim = true;
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.4);
        totalEmissiveRadiance += (diffuseColor.rgb * 0.6 + vec3(0.14, 0.11, 0.2)) * rim * 0.75;`);
    };
    m.customProgramCacheKey = () => 'seeker-rim';
  });
}
export { rimmed };

export const POSES = {
  stand:   { s: [1, 1, 1], arm: 0.5, spread: 0, roll: 0 },
  stretch: { s: [0.72, 1.45, 0.75], arm: 2.75, spread: -0.06, roll: 0 },
  squish:  { s: [1.42, 0.55, 1.05], arm: 1.35, spread: 0.08, roll: 0 },
  ball:    { s: [1.06, 0.86, 1.06], arm: 0.05, spread: -0.2, roll: 0 },
  star:    { s: [1.08, 1.04, 0.62], arm: 2.05, spread: 0.3, roll: 0 },
  climb:   { s: [0.8, 1.1, 0.8], arm: 0.9, spread: 0.12, roll: -Math.PI / 2 },
  hang:    { s: [1, 1, 0.8], arm: 1.3, spread: 0.1, roll: Math.PI },
  long:    { s: [1.4, 0.72, 0.85], arm: 1.7, spread: 0.2, roll: 0 },
};

// Paint that lines up with the surface behind: each pixel looks along the line from the seeker's
// eye, through Dab, onto that surface, and takes the pattern from there.
export function paintMaterial(look, brushed) {
  const u = {
    eye: { value: new THREE.Vector3(0, 5, 12) },
    planeN: { value: new THREE.Vector3(0, 0, 1) },
    planeD: { value: -3.4 },
    flatk: { value: 0.2 },
    tag: { value: 1 },
  };
  const mat = new THREE.MeshLambertMaterial({ map: makeTexture(look), emissive: 0x000000 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    if (brushed) {
      // Hand paint goes over the base coat.
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aPaint;\nattribute vec4 aInk;\nattribute float aKind;\nattribute vec2 aRest;\nattribute vec2 aLine;\nvarying highp vec4 vPaint;\nvarying highp vec4 vInk;\nvarying highp vec2 vRest;\nvarying highp vec2 vLine;\nflat varying highp float vKind;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = aPaint; vInk = aInk; vRest = aRest; vLine = aLine; vKind = aKind;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying highp vec4 vPaint;\nvarying highp vec4 vInk;\nvarying highp vec2 vRest;\nvarying highp vec2 vLine;\nflat varying highp float vKind;' + PRINT_GLSL)
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb = diffuseColor.rgb * (1.0 - vPaint.a) + vPaint.rgb;
          vec2 fw = fwidth(vRest), fp = fwidth(vLine);
          if (vInk.a > 0.01 && vKind > 0.5) {
            bool lined = vKind > 8.5;
            vec2 at = lined ? vLine : vRest, f = lined ? fp : fw;
            float d = inPrint(int(lined ? vKind - 7.5 : vKind + 0.5), at), e = clamp((f.x + f.y) * 1.6, 0.004, 0.2);
            float m = smoothstep(-e, e, d);
            diffuseColor.rgb = diffuseColor.rgb * (1.0 - vInk.a * m) + vInk.rgb * m;
          }`);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDab;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDab = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDab;\nuniform vec3 eye;\nuniform vec3 planeN;\nuniform float planeD;\nuniform float flatk;\nuniform float tag;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = tag;')
      .replace('#include <map_fragment>', `
        vec3 ray = vDab - eye;
        float den = dot(ray, planeN);
        float k = abs(den) > 0.001 ? (planeD - dot(eye, planeN)) / den : 1.0;
        vec3 q = eye + ray * k;
        vec3 an = abs(planeN);
        vec2 puv = (an.y >= an.x && an.y >= an.z) ? vec2(q.x, -q.z) : (an.x >= an.z ? q.zy : q.xy);
        diffuseColor *= texture2D(map, puv);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(planeN, 0.0)).xyz), flatk));');
  };
  mat.customProgramCacheKey = () => (brushed ? 'dab-brushed' : 'dab');
  return { mat, u };
}

// Skin pieces. Every piece is paintable; her own Dab gets a finer skin so the brush has points to land on.
function blobGeo(rx, ry, rz, fine, around = 64) {
  const n = fine ? around : Math.max(12, around >> 2);
  return new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(rx, ry, rz);
}
// A round tube along a path that gets thinner toward the end: the curled tail.
function taperGeo(points, from, to, fine) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const rows = fine ? 80 : 30, around = fine ? 24 : 10;
  const geo = new THREE.TubeGeometry(path, rows, 1, around), pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    path.getPointAt(i / rows, c);
    const r = from + (to - from) * (i / rows);
    for (let j = 0; j <= around; j++) {
      const k = i * (around + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return geo;
}
const TAIL = [[0.3, -0.04], [0.54, -0.06], [0.69, -0.2], [0.69, -0.4], [0.55, -0.52], [0.41, -0.45], [0.41, -0.31], [0.51, -0.27], [0.57, -0.34], [0.52, -0.39]];

// brush: her own Dab, which she can paint by hand.
export function makeDab(look, { brush = false } = {}) {
  const paint = paintMaterial(look, brush);
  const root = new THREE.Group();   // placed in the room
  const body = new THREE.Group();   // posed and bounced
  root.add(body);
  body.userData.skin = 'body';
  const skin = [];
  const part = (geo, x = 0, y = 0, z = 0, parent = body) => {
    const mesh = new THREE.Mesh(geo, paint.mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    skin.push(mesh);
    parent.add(mesh);
    return mesh;
  };

  // Dab is a little chameleon, seen from the side with her head to the left.
  part(blobGeo(0.45, 0.32, 0.24, brush, 72), 0.04, -0.04);
  part(blobGeo(0.27, 0.23, 0.21, brush, 56), -0.34, 0.12);
  part(blobGeo(0.19, 0.13, 0.15, brush, 40), -0.55, 0.05);
  // the tall rounded crest at the back of her head
  part(blobGeo(0.11, 0.23, 0.1, brush, 40), -0.24, 0.32).rotation.z = -0.65;
  // bumps down her back
  for (const [x, y, r] of [[-0.06, 0.27, 0.07], [0.09, 0.28, 0.068], [0.23, 0.24, 0.062], [0.36, 0.16, 0.054]]) part(blobGeo(r, r, r * 0.8, brush, 24), x, y);
  part(taperGeo(TAIL, 0.13, 0.04, brush));
  part(blobGeo(0.04, 0.04, 0.04, brush, 20), 0.52, -0.39);
  // two big round eyes that stick out
  for (const side of [-1, 1]) part(blobGeo(0.155, 0.155, 0.11, brush, 40), -0.39, 0.19, side * 0.18);

  // Four bent legs, each with a two-toed gripping foot.
  const legs = [];
  for (const [x, end] of [[-0.2, -1], [0.22, 1]]) for (const z of [0.17, -0.17]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.2, z);
    pivot.userData = { x, end };
    body.add(pivot);
    part(blobGeo(0.08, 0.19, 0.08, brush, 28), end * 0.04, -0.14, 0, pivot).rotation.z = end * 0.3;
    for (const toe of [-1, 1]) part(blobGeo(0.085, 0.048, 0.062, brush, 24), end * 0.08 + toe * 0.07, -0.33, 0, pivot).rotation.z = -toe * 0.35;
    legs.push(pivot);
  }

  const white = solid(0xffffff, { emissive: 0x333333 }), ink = basic(0x2b1c48);
  const face = new THREE.Group();
  body.add(face);
  const open = new THREE.Group(), shut = new THREE.Group();
  face.add(open, shut);
  const pupils = [], mouths = [], cheeks = [];
  for (const side of [-1, 1]) {
    open.add(ball(0.092, white, -0.39, 0.19, side * 0.272, 1, 1, 0.45));
    const p = ball(0.052, ink, -0.405, 0.188, side * 0.308, 1, 1.1, 0.4);
    p.add(ball(0.02, basic(0xffffff), 0.016, 0.02, side * 0.05));
    p.userData.home = [p.position.x, p.position.y];
    open.add(p);
    pupils.push(p);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 14, Math.PI), ink);
    lid.position.set(-0.39, 0.17, side * 0.3);
    shut.add(lid);
    // the long chameleon grin, lying on her cheek
    const line = new THREE.CatmullRomCurve3([[-0.725, 0.055, 0.04], [-0.64, 0.012, 0.135], [-0.52, -0.004, 0.19], [-0.41, 0.004, 0.215], [-0.33, 0.055, 0.224]]
      .map(([x, y, z]) => new THREE.Vector3(x, y, side * z)));
    const mouth = new THREE.Mesh(new THREE.TubeGeometry(line, 24, 0.014, 6), ink);
    face.add(mouth);
    mouths.push(mouth);
    face.add(ball(0.018, ink, -0.68, 0.11, side * 0.09));
    const cheek = ball(0.055, basic(0xff5f8f, { transparent: true, opacity: 0.55 }), -0.27, 0.05, side * 0.205, 1.2, 0.75, 0.3);
    face.add(cheek);
    cheeks.push(cheek);
  }
  shut.visible = false;
  // Closed eyes are dark in plain view, and only a shade darker than the paint while hiding.
  const lidMat = basic(0x2b1c48);
  shut.children.forEach((lid) => { lid.material = lidMat; });
  const tintLids = () => { if (dab.hidden) lidMat.color.set(dab.brush?.mainColor() || dab.look.c1).multiplyScalar(0.72); else lidMat.color.set(0x2b1c48); };

  // A soft darker edge, so a hider still reads as a little someone.
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0x2b1c48, side: THREE.BackSide, transparent: true, opacity: 0.8 });
  let edges = null;
  // The same pieces puffed out a little, so the edge is even all round.
  const makeEdges = () => skin.map((m) => {
    const geo = m.geometry.clone(), pos = geo.attributes.position, nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * 0.03, pos.getY(i) + nor.getY(i) * 0.03, pos.getZ(i) + nor.getZ(i) * 0.03);
    const e = new THREE.Mesh(geo, edgeMat);
    m.add(e);
    return e;
  });

  const dab = {
    root, body, face, skin, look, paint,
    brush: brush ? makeBrush(skin) : null,
    // Hats, wings and robot parts. They tuck away while she hides.
    gear: null,
    wear(list) {
      if (dab.gear) { body.remove(dab.gear); dab.gear.traverse((o) => { o.geometry?.dispose(); }); }
      dab.gear = list && list.length ? dressUp(list) : null;
      if (dab.gear) { body.add(dab.gear); dab.gear.visible = !dab.hidden; }
    },
    outline(on) {
      edgeMat.color.set(dab.look.c1).multiplyScalar(0.35);
      if (on) edges ||= makeEdges();
      edges?.forEach((e) => { e.visible = on; });
    },
    pose: 'stand',
    squash: 0, squashV: 0,
    // loose: up on her feet and walking, not holding a pose. stride: how far she has walked.
    loose: false, stride: 0, flat: false,
    cur: { s: [1, 1, 1], arm: 0.5, spread: 0, roll: 0 },
    eyesShut: false,
    blinkAt: 1 + Math.random() * 3,
    setLook(next) { dab.look = next; paint.mat.map.dispose(); paint.mat.map = makeTexture(next); tintLids(); },
    bounce(v = 5) { dab.squashV += v; },
    halfHeight: () => 0.6 * POSES[dab.pose].s[1],
    // While hidden: smile and cheeks tuck away and the paint flattens into the surface.
    hidden: false,
    setHidden(on) {
      dab.hidden = on;
      tintLids();
      dab.eyesShut = on;
      if (dab.gear) dab.gear.visible = !on;
      mouths.forEach((m) => { m.visible = !on; });
      cheeks.forEach((c) => { c.visible = !on; });
      skin.forEach((m) => { m.castShadow = !on; });
    },
    snap() {
      const t = POSES[dab.pose];
      dab.cur = { s: [...t.s], arm: t.arm, spread: t.spread, roll: t.roll };
      paint.u.flatk.value = dab.hidden || dab.flat ? (dab.solid ? 0.6 : 0.88) : 0.15;
      dab.update(0, 0);
    },
    update(dt, t) {
      const target = dab.loose ? POSES.stand : POSES[dab.pose], k = Math.min(1, dt * 12), c = dab.cur;
      for (let i = 0; i < 3; i++) c.s[i] += (target.s[i] - c.s[i]) * k;
      c.arm += (target.arm - c.arm) * k;
      c.spread += (target.spread - c.spread) * k;
      c.roll += (target.roll - c.roll) * k;
      body.rotation.z = c.roll;
      dab.squashV += (-dab.squash * 190 - dab.squashV * 11) * dt;
      dab.squash += dab.squashV * dt;
      const q = Math.max(-0.35, Math.min(0.35, dab.squash * 0.35)), breathe = dab.hidden || dab.still || dab.flat ? 0 : Math.sin(t * 2.6) * 0.018;
      body.scale.set(c.s[0] * (1 - q * 0.6 - breathe * 0.5), c.s[1] * (1 + q + breathe), c.s[2] * (1 - q * 0.6 - breathe * 0.5));
      legs.forEach((leg) => { const { x, end } = leg.userData; leg.rotation.z = end * (c.arm - 0.5) * 0.55 + (dab.loose ? Math.sin(dab.stride * 9 + x * 8 + leg.position.z * 18) * 0.55 : 0); leg.position.x = x + end * c.spread * 0.45; });
      const fl = dab.hidden || dab.flat ? (dab.solid ? 0.6 : 0.88) : 0.15;
      paint.u.flatk.value += (fl - paint.u.flatk.value) * Math.min(1, dt * 4);
      dab.gear?.userData.spin?.forEach((fn) => fn(t));
      dab.blinkAt -= dt;
      const blinking = dab.blinkAt < 0;
      if (dab.blinkAt < -0.13) dab.blinkAt = 2 + Math.random() * 3;
      const closed = dab.eyesShut || blinking;
      open.visible = !closed;
      shut.visible = closed;
      face.position.z = 0;
    },
    lookAtSide(x, y) { pupils.forEach((p) => { p.position.x = p.userData.home[0] + x * 0.022; p.position.y = p.userData.home[1] + y * 0.018; }); },
    dispose() {
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      paint.mat.map.dispose();
      paint.mat.dispose();
      lidMat.dispose();
      edgeMat.dispose();
    },
  };
  return dab;
}

export function makeHoot() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const brown = solid(0xa9714b), dark = solid(0x7a4d33), cream = solid(0xf7dfb4), white = solid(0xffffff, { emissive: 0x333333 });
  const gold = solid(0xffc23c, { emissive: 0x4a3000 }), ink = basic(0x2b1c48), purple = solid(0x7a4fe0);
  body.add(ball(0.55, brown, 0, 0, 0, 1, 1.12, 0.92));
  body.add(ball(0.4, cream, 0, -0.16, 0.22, 1, 1.05, 0.8));
  for (const [x, y] of [[-0.13, -0.08], [0.13, -0.08], [0, -0.26], [-0.14, -0.4], [0.14, -0.4]]) body.add(ball(0.045, brown, x, y, 0.53, 1.3, 0.8, 0.5));
  for (const side of [-1, 1]) {
    body.add(ball(0.23, white, side * 0.21, 0.22, 0.4, 1, 1, 0.6));
    body.add(ball(0.1, ink, side * 0.19, 0.22, 0.53, 1, 1, 0.5));
    body.add(ball(0.034, basic(0xffffff), side * 0.19 + 0.035, 0.265, 0.585));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.028, 8, 26), purple);
    ring.position.set(side * 0.22, 0.22, 0.55);
    body.add(ring);
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.36, 10), dark);
    tuft.position.set(side * 0.33, 0.62, 0);
    tuft.rotation.z = -side * 0.55;
    body.add(tuft);
    body.add(ball(0.11, gold, side * 0.18, -0.64, 0.12, 1.1, 0.55, 1.3));
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 10), gold);
  beak.position.set(0, 0.04, 0.58);
  beak.rotation.x = Math.PI * 0.82;
  body.add(beak);
  // A different hat for every room he searches.
  const red = solid(0xe8484f), blue = solid(0x3f86e8), straw = solid(0xffd257), lime = solid(0x8ee53f);
  const cyl = (r1, r2, h, mat, y, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 18), mat); m.position.set(x, y, z); return m; };
  const hats = {
    pantry: [cyl(0.22, 0.22, 0.18, white, 0.68), ball(0.2, white, -0.14, 0.86), ball(0.23, white, 0.05, 0.93), ball(0.18, white, 0.2, 0.83)],
    studio: [ball(0.34, red, -0.05, 0.68, 0, 1.15, 0.45, 1), cyl(0.025, 0.025, 0.13, ink, 0.86, -0.05)],
    market: [cyl(0.52, 0.52, 0.05, straw, 0.64), cyl(0.24, 0.29, 0.24, straw, 0.76), cyl(0.295, 0.3, 0.07, red, 0.69)],
    train: [cyl(0.31, 0.27, 0.22, blue, 0.74), cyl(0.36, 0.36, 0.05, ink, 0.63, 0, 0.1), ball(0.06, gold, 0, 0.75, 0.3)],
    theater: [cyl(0.23, 0.25, 0.27, red, 0.77), cyl(0.255, 0.255, 0.06, gold, 0.68)],
    lab: [cyl(0.4, 0.4, 0.07, ink, 0.56), ...[-0.18, 0.18].flatMap((x) => [ball(0.14, gold, x, 0.6, 0.34, 1, 1, 0.5), ball(0.1, lime, x, 0.6, 0.4, 1, 1, 0.5)])],
  };
  for (const parts of Object.values(hats)) body.add(...parts);
  const setHat = (id) => Object.entries(hats).forEach(([key, parts]) => parts.forEach((m) => { m.visible = key === id; }));
  setHat('pantry');
  const wings = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.46, 0.05, 0);
    pivot.add(ball(0.3, dark, side * 0.14, -0.14, 0, 0.55, 1.25, 0.4));
    body.add(pivot);
    return pivot;
  });
  // Magnifying glass held in one wing
  const glass = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.04, 8, 26), gold);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.2, 26), basic(0xbfeaff, { transparent: true, opacity: 0.4 }));
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 10), dark);
  handle.position.set(0, -0.35, 0);
  glass.add(rim, lens, handle);
  glass.position.set(0.72, -0.05, 0.45);
  glass.rotation.z = -0.35;
  body.add(glass);
  root.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  // Eyelids, so he blinks, and ruffled chest feathers.
  const lids = [-1, 1].map((side) => {
    const lid = ball(0.24, dark, side * 0.21, 0.22, 0.47, 1, 1, 0.62);
    lid.visible = false;
    body.add(lid);
    return lid;
  });
  rimmed(root);
  return {
    root,
    setHat,
    update(dt, t, busy) {
      const shut = t % 3.4 > 3.26;
      lids.forEach((l) => { l.visible = shut; });
      // he cocks his head from side to side while he hunts
      body.rotation.z = Math.sin(t * (busy ? 2.3 : 0.8)) * (busy ? 0.16 : 0.05);
      const flap = Math.sin(t * (busy ? 13 : 7));
      wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.45 + flap * 0.45); });
      body.position.y = Math.sin(t * 3) * 0.08;
      glass.rotation.y = busy ? Math.sin(t * 4) * 0.4 : 0;
    },
  };
}

export const START_LOOK = L('#ff6fae');
