// Dab's own gear: robot parts, wings and finery she earns with stars and mixes as she likes.
// One thing per place (head, face, back, tail). Head is to the left (-x), up is +y.
import * as THREE from './vendor/three.module.js';

export const GEAR = [
  { id: 'bow', name: 'Big bow', slot: 'head', stars: 0 },
  { id: 'antenna', name: 'Robo antennas', slot: 'head', stars: 1 },
  { id: 'visor', name: 'Star visor', slot: 'face', stars: 3 },
  { id: 'wings', name: 'Butterfly wings', slot: 'back', stars: 5 },
  { id: 'beacon', name: 'Tail beacon', slot: 'tail', stars: 7 },
  { id: 'jet', name: 'Jet pack', slot: 'back', stars: 10 },
  { id: 'crown', name: 'Crown', slot: 'head', stars: 13 },
  { id: 'plates', name: 'Mech armor', slot: 'back', stars: 17 },
  { id: 'glasses', name: 'Heart glasses', slot: 'face', stars: 21 },
  { id: 'unicorn', name: 'Rainbow horn', slot: 'head', stars: 26 },
];
export const slotOf = (id) => GEAR.find((g) => g.id === id)?.slot;
export const starsOf = (save) => [save.hide, save.two, save.seek].reduce((sum, part) => sum + Object.values(part).reduce((a, b) => a + b, 0), 0);
// Putting something on takes off whatever was in the same place; tapping it again takes it off.
export function toggleGear(list, id) {
  if (list.includes(id)) return list.filter((g) => g !== id);
  return [...list.filter((g) => slotOf(g) !== slotOf(id)), id];
}
export const cleanGear = (list) => (Array.isArray(list) ? list.filter((id, i) => slotOf(id) && list.findIndex((o) => slotOf(o) === slotOf(id)) === i) : []);

export function dressUp(list) {
  const root = new THREE.Group(), spin = root.userData.spin = [];
  const lam = (color, emissive = 0) => new THREE.MeshLambertMaterial({ color, emissive });
  const metal = lam(0xc9d6ea, 0x1a2030), dark = lam(0x4b5876), gold = lam(0xffc93c, 0x4a3000), pink = lam(0xff5fa8), glow = new THREE.MeshBasicMaterial({ color: 0x4ff0ff });
  const add = (geo, mat, x, y, z = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent = root) => { const m = add(new THREE.SphereGeometry(r, 16, 12), mat, x, y, z, parent); m.scale.set(sx, sy, sz); return m; };
  const tube = (a, b, h, mat, x, y, z = 0, parent = root) => add(new THREE.CylinderGeometry(a, b, h, 14), mat, x, y, z, parent);
  const heart = (s) => { const h = new THREE.Shape(); h.moveTo(0, -s); h.bezierCurveTo(-s * 1.6, s * 0.1, -s * 0.7, s * 1.2, 0, s * 0.45); h.bezierCurveTo(s * 0.7, s * 1.2, s * 1.6, s * 0.1, 0, -s); return h; };
  const make = {
    bow() {
      for (const d of [-1, 1]) ball(0.13, pink, -0.33 + d * 0.14, 0.52, 0.06, 1.05, 0.8, 0.5).rotation.z = d * 0.5;
      ball(0.07, gold, -0.33, 0.51, 0.1);
    },
    antenna() {
      for (const d of [-1, 1]) {
        const rod = tube(0.014, 0.018, 0.36, metal, -0.42, 0.5, d * 0.11); rod.rotation.set(d * 0.35, 0, 0.2);
        const tip = ball(0.052, glow, -0.46, 0.69, d * 0.18); spin.push((t) => tip.scale.setScalar(1 + Math.sin(t * 5 + d) * 0.18));
        tube(0.05, 0.06, 0.05, dark, -0.39, 0.34, d * 0.08);
      }
    },
    visor() {
      const band = add(new THREE.TorusGeometry(0.235, 0.035, 8, 30), dark, -0.39, 0.19, 0); band.rotation.y = Math.PI / 2; band.scale.set(1.25, 0.85, 1);
      for (const d of [-1, 1]) { const g = add(new THREE.TorusGeometry(0.135, 0.032, 8, 5), gold, -0.39, 0.19, d * 0.3); g.rotation.z = 0.31; }
    },
    wings() {
      const colors = [0xff7ac0, 0x8f7bff];
      for (const d of [-1, 1]) {
        const wing = new THREE.Group(); wing.position.set(0.06, 0.24, d * 0.08); root.add(wing);
        ball(0.3, lam(colors[0], 0x301020), 0.08, 0.3, 0, 0.8, 1.15, 0.1, wing); ball(0.2, lam(colors[1], 0x101030), 0.3, 0.12, 0, 1.05, 0.75, 0.1, wing);
        ball(0.09, gold, 0.06, 0.4, d * 0.02, 1, 1, 0.3, wing); ball(0.06, gold, 0.33, 0.13, d * 0.02, 1, 1, 0.3, wing);
        spin.push((t) => { wing.rotation.x = d * (0.5 + Math.sin(t * 6) * 0.35); });
      }
    },
    beacon() {
      tube(0.075, 0.09, 0.05, dark, 0.7, -0.05); const lamp = ball(0.075, glow, 0.7, 0.02, 0);
      const ring = add(new THREE.TorusGeometry(0.13, 0.014, 6, 24), gold, 0.7, 0.02); spin.push((t) => { ring.rotation.set(t * 2, t * 1.4, 0); lamp.scale.setScalar(1 + Math.max(0, Math.sin(t * 4)) * 0.35); });
    },
    jet() {
      for (const d of [-1, 1]) {
        const can = tube(0.095, 0.095, 0.36, metal, 0.14, 0.34, d * 0.12); can.rotation.z = Math.PI / 2;
        const nose = add(new THREE.ConeGeometry(0.095, 0.14, 14), pink, -0.11, 0.34, d * 0.12); nose.rotation.z = Math.PI / 2;
        tube(0.07, 0.1, 0.06, dark, 0.35, 0.34, d * 0.12).rotation.z = Math.PI / 2;
        const fire = add(new THREE.ConeGeometry(0.065, 0.24, 10), new THREE.MeshBasicMaterial({ color: 0xffb02e }), 0.49, 0.34, d * 0.12); fire.rotation.z = -Math.PI / 2;
        spin.push((t) => { fire.scale.y = 0.75 + Math.abs(Math.sin(t * 17 + d)) * 0.5; });
      }
    },
    crown() {
      const c = new THREE.Group(); c.position.set(-0.36, 0.42, 0); c.rotation.z = 0.12; root.add(c);
      tube(0.15, 0.14, 0.09, gold, 0, 0.02, 0, c);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, s = add(new THREE.ConeGeometry(0.045, 0.14, 8), gold, Math.cos(a) * 0.12, 0.12, Math.sin(a) * 0.12, c); s.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); ball(0.026, i % 2 ? pink : glow, Math.cos(a) * 0.14, 0.2, Math.sin(a) * 0.14, 1, 1, 1, c); }
    },
    plates() {
      [[-0.08, 0.27, 0.16, 0.5], [0.1, 0.3, 0.18, 0], [0.28, 0.24, 0.15, -0.5]].forEach(([x, y, r, turn]) => {
        const plate = ball(r, metal, x, y, 0, 1, 0.42, 1.35); plate.rotation.z = turn; const fin = add(new THREE.ConeGeometry(0.06, 0.2, 4), pink, x, y + 0.11); fin.rotation.z = turn - 0.3;
        for (const d of [-1, 1]) ball(0.022, gold, x, y, d * r * 1.25);
      });
      for (const d of [-1, 1]) { ball(0.09, dark, 0.06, 0.02, d * 0.23, 1, 1, 0.5); const core = ball(0.052, glow, 0.06, 0.02, d * 0.265, 1, 1, 0.5); spin.push((t) => core.scale.setScalar(1 + Math.sin(t * 3) * 0.12)); }
    },
    glasses() {
      for (const d of [-1, 1]) {
        const lens = add(new THREE.ExtrudeGeometry(heart(0.14), { depth: 0.02, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.012, bevelSegments: 2 }), pink, -0.39, 0.18, d * 0.335 - 0.01);
        const hole = add(new THREE.ShapeGeometry(heart(0.095)), new THREE.MeshBasicMaterial({ color: 0xffd9ef, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }), -0.39, 0.185, d * 0.375); hole.castShadow = lens.castShadow = false;
      }
      tube(0.016, 0.016, 0.6, pink, -0.5, 0.3).rotation.x = Math.PI / 2;
    },
    unicorn() {
      const horn = new THREE.Group(); horn.position.set(-0.46, 0.36, 0); horn.rotation.z = 0.35; root.add(horn);
      [0xff5f8f, 0xffb13f, 0xffe14d, 0x6fdc6a, 0x4fc3ff, 0xa97bff].forEach((c, i) => tube(0.066 - i * 0.011, 0.077 - i * 0.011, 0.062, lam(c, 0x201018), 0, 0.03 + i * 0.06, 0, horn));
    },
  };
  for (const id of list) make[id]?.();
  return root;
}
