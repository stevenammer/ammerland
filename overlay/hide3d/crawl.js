// Getting about like a chameleon: along the floor, up a wall, over the top of a cupboard and down the other side.
import * as THREE from './vendor/three.module.js';

export const LIMIT = { x: 5.02, high: 4.35, back: -3.6, front: 3.05 };
const LIFT = 0.28, UNDER = -0.35; // she never hangs under a shelf
const from = new THREE.Vector3(), way = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
const inside = (p) => Math.abs(p.x) <= LIMIT.x && p.y <= LIMIT.high && p.y >= -0.3 && p.z >= LIMIT.back && p.z <= LIMIT.front;

// cast(origin, direction, reach) gives the first { point, normal } or null.
// Moves place and up (the way her back points) a small step along dir. Says what happened.
export function crawl(cast, place, up, dir, far) {
  const land = (hit) => { if (!hit || hit.normal.y < UNDER || !inside(hit.point)) return false; place.copy(hit.point); up.copy(hit.normal); return true; };
  // Something in front: climb it.
  let hit = cast(from.copy(place).addScaledVector(up, LIFT), dir, far + 0.3);
  if (hit && hit.normal.dot(dir) < -0.3) return land(hit) ? 'climb' : 'stop';
  // Still the same surface, or one a little higher or lower.
  hit = cast(from.copy(place).addScaledVector(dir, far).addScaledVector(up, LIFT), way.copy(up).negate(), LIFT + 0.3);
  if (hit) return land(hit) ? 'walk' : 'stop';
  // Past an edge: round it and down the other side.
  hit = cast(from.copy(place).addScaledVector(dir, far + 0.12).addScaledVector(up, -0.16), way.copy(dir).negate(), 0.5);
  if (hit && hit.normal.dot(dir) > 0.3 && land(hit)) return 'over';
  return letGo(cast, place, up, from.copy(place).addScaledVector(dir, far + 0.15).addScaledVector(up, LIFT).clone()) ? 'drop' : 'stop';
}
// Straight down to whatever is below.
export function letGo(cast, place, up, start = place.clone().addScaledVector(up, 0.45)) {
  if (!inside(start)) return false;
  const hit = cast(start, down, 6);
  if (!hit || hit.normal.y < 0.5) return false;
  place.copy(hit.point);
  up.copy(hit.normal);
  return true;
}
// Which way a push on the stick means on this surface, as the picture shows it: away from her on the floor, up on a wall.
const right = new THREE.Vector3(), rise = new THREE.Vector3(), ahead = new THREE.Vector3();
export function heading(out, camera, up, x, y) {
  camera.updateMatrixWorld();
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  rise.setFromMatrixColumn(camera.matrixWorld, 1);
  ahead.setFromMatrixColumn(camera.matrixWorld, 2).negate();
  out.copy(right).multiplyScalar(x).addScaledVector(rise.addScaledVector(ahead, 0.6), -y);
  out.addScaledVector(up, -out.dot(up));
  return out.lengthSq() < 1e-6 ? out.set(0, 0, 0) : out.normalize();
}
// How she stands while she walks: feet on the surface, nose where she is going. Her nose is at -x.
const ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), turn = new THREE.Matrix4();
export function stance(quat, up, dir) {
  ay.copy(up).normalize();
  ax.copy(dir).addScaledVector(ay, -dir.dot(ay));
  if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0).addScaledVector(ay, -ay.x);
  ax.normalize().negate();
  az.crossVectors(ax, ay);
  return quat.setFromRotationMatrix(turn.makeBasis(ax, ay, az));
}
