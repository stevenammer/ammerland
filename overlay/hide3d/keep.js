// What she makes and wants back: her own Dab, the camouflage she is working on, and her photo album.
import { PATTERNS } from './kit.js';
import { POSES } from './critter.js';
import { cleanGear } from './gear.js';

const MINE = 'hide3d.mine.v1', CAMO = 'hide3d.camo.v1', ALBUM = 'hide3d.album.v1';
export const PHOTOS = 8;
const HEX = /^#[0-9a-f]{6}$/i;
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } };
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);

export function cleanLook(l) {
  if (!l || !HEX.test(l.c1) || !HEX.test(l.c2) || !PATTERNS.includes(l.pat)) return null;
  return { c1: l.c1, c2: l.pat === 'plain' ? l.c1 : l.c2, pat: l.pat };
}
export function cleanMine(d) {
  return { look: cleanLook(d?.look), gear: cleanGear(d?.gear), paint: typeof d?.paint === 'string' ? d.paint : '' };
}
export function cleanCamo(d) {
  const look = cleanLook(d?.look);
  if (!look || typeof d.room !== 'string' || !Object.hasOwn(POSES, d.pose)) return null;
  const at = [num(d.at?.[0], -5, 5), num(d.at?.[1], -0.2, 5), num(d.at?.[2], -3.6, 3.6)], n = [0, 1, 2].map((k) => num(d.n?.[k], -1, 1));
  if ([...at, ...n].includes(null) || Math.hypot(...n) < 0.5) return null;
  return { room: d.room, look, pose: d.pose, at, n, second: HEX.test(d.second) ? d.second : look.c2, paint: typeof d.paint === 'string' ? d.paint : '' };
}
export const cleanAlbum = (d) => (Array.isArray(d) ? d.filter((p) => p && typeof p.img === 'string' && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(p.img)).slice(0, PHOTOS)
  .map((p) => ({ img: p.img, room: typeof p.room === 'string' ? p.room : '', blend: Math.round(num(p.blend, 0, 100) ?? 0) })) : []);

export const mine = () => cleanMine(read(MINE));
export const keepMine = (m) => write(MINE, m);
export const camo = () => cleanCamo(read(CAMO));
export const keepCamo = (c) => write(CAMO, c);
export const dropCamo = () => { try { localStorage.removeItem(CAMO); } catch (e) { /* nothing to drop */ } };
export const album = () => cleanAlbum(read(ALBUM));
// Newest first; the oldest makes room. If the tablet is nearly full, keep fewer.
export function addPhoto(photo) {
  const all = [photo, ...album()].slice(0, PHOTOS);
  while (all.length && !write(ALBUM, all)) all.pop();
}
