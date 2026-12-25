// The squishy look and feel: one cheap glossy shader, and a soft body that bends in the vertex shader.
import * as THREE from '../hide3d/vendor/three.module.js';
THREE.ColorManagement.enabled = false;
export { THREE };

const VERT = `
attribute vec3 color; attribute float aGloss;
uniform vec3 uDentP[3]; uniform vec4 uDentD[3];
uniform float uRad, uHeight, uPhase, uJiggle; uniform vec3 uSquash; uniform vec2 uLean; uniform float uSlab;
varying vec3 vC, vN, vView, vObj, vEye; varying float vG, vH, vPress;
vec3 deform(vec3 p){
  for(int i=0;i<3;i++){
    float amp = length(uDentD[i].xyz);
    if(amp < 0.0005) continue;
    vec3 q = p - uDentP[i]; float d = length(q);
    float f = exp(-d*d/(uRad*uRad));
    float ring = (d - 1.5*uRad)/(0.8*uRad);
    p += uDentD[i].xyz * f;
    p += normalize(p - vec3(0.0, uHeight*0.45, 0.0)) * amp * uDentD[i].w * exp(-ring*ring);
  }
  float h = clamp(p.y/uHeight, 0.0, 1.0);
  float belly = 1.0 + (1.0 - uSquash.y) * sin(3.14159*h) * 0.5 * (1.0 - 0.8*uSlab);
  p.y *= uSquash.y;
  p.x *= uSquash.x * belly; p.z *= uSquash.z * belly;
  p.xz += uLean * h * h;
  // after a let-go, a ripple runs up through the jelly
  p.xz *= 1.0 + uJiggle * sin(h*9.0 - uPhase) * (0.3 + h);
  return p;
}
void main(){
  vec3 n = normalize(normal);
  vec3 t = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0,1.0,0.0) : vec3(1.0,0.0,0.0)));
  vec3 b = cross(n, t);
  vec3 p0 = deform(position);
  vec3 p1 = deform(position + t*0.03);
  vec3 p2 = deform(position + b*0.03);
  vec3 nn = normalize(cross(p1-p0, p2-p0));
  // how deep a finger is in here, so the hollow is shaded and the squish can be seen
  float press = 0.0;
  for(int i=0;i<3;i++){
    vec3 q = position - uDentP[i];
    press += length(uDentD[i].xyz) * exp(-dot(q,q)/(uRad*uRad*0.55));
  }
  vPress = min(press*2.2, 1.0);
  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vN = normalize(normalMatrix * nn); vView = -mv.xyz; vObj = position; vEye = -mv.xyz*mat3(modelViewMatrix); vC = color; vG = aGloss;
  vH = (modelMatrix * vec4(p0,1.0)).y;
  gl_Position = projectionMatrix * mv;
}`;

// Light is painted in: a wrapped key light, a see-through rim, and two studio reflections.
export const SHADE = `
vec3 shade(vec3 base, vec3 N, vec3 V, float gloss){
  vec3 L = normalize(vec3(-0.55, 0.75, 0.6));
  float wrap = clamp((dot(N,L)+0.55)/1.55, 0.0, 1.0);
  vec3 deep = base*base*0.55 + base*0.18 + vec3(0.05,0.01,0.09);
  vec3 col = mix(deep, base*1.06, smoothstep(0.0, 1.0, wrap));
  float nv = clamp(dot(N,V), 0.0, 1.0);
  float rim = (1.0-nv)*(1.0-nv);
  col += (base*0.55 + 0.12) * rim * 0.6;
  // light that soaks in and glows back out, strongest round the underside
  col += base*base * (1.0-wrap) * (0.16 + 0.3*(1.0-nv));
  vec3 R = reflect(-V, N);
  // the room in the surface: pale window above, warm table below
  vec3 room = mix(vec3(1.0,0.72,0.62), vec3(0.78,0.9,1.0), smoothstep(-0.25, 0.45, R.y));
  col = mix(col, room, (0.04 + 0.3*rim) * clamp(gloss, 0.0, 1.0));
  vec2 w = vec2(dot(R, normalize(vec3(0.8,0.0,0.6))), dot(R, normalize(vec3(-0.3,0.9,-0.1))));
  float box = smoothstep(0.34,0.20,abs(w.x+0.5)) * smoothstep(0.26,0.14,abs(w.y-0.55));
  float dotl = pow(clamp(dot(R, normalize(vec3(-0.45,0.6,0.66))),0.0,1.0), 90.0);
  float soft = pow(clamp(dot(R, L),0.0,1.0), 9.0);
  float kick = pow(clamp(dot(R, normalize(vec3(0.8,-0.25,0.35))),0.0,1.0), 14.0);
  float pane = smoothstep(0.02,0.05,abs(w.x+0.5)) * smoothstep(0.015,0.04,abs(w.y-0.55));
  col += gloss * (box*pane*0.62 + dotl*0.85 + soft*0.16) + kick*0.16*vec3(1.0,0.75,0.95);
  return col;
}`;

const FRAG = `
precision highp float;
uniform float uTime, uGlitter, uFade; uniform vec4 uMade;
varying vec3 vC, vN, vView, vObj, vEye; varying float vG, vH, vPress;
${SHADE}
float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float lump(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z);
}
// Flakes hanging at a depth under the skin. They slide past each other as the toy turns.
vec3 flakes(vec3 p, float fine, float some, float turn){
  vec3 g = p*fine, cell = floor(g); float h = hash(cell);
  if(h < some) return vec3(0.0);
  float d = length((fract(g)-0.5)*vec3(1.0,1.0,0.6) - 0.2*(vec3(hash(cell+1.0),hash(cell+2.0),hash(cell+3.0))-0.5));
  float tw = pow(abs(sin(uTime*0.9 + h*120.0 + turn*17.0)), 7.0);
  return smoothstep(0.34, 0.16, d) * (0.16 + 1.2*tw) * mix(vec3(1.0), 0.55+0.45*cos(6.28*(h*13.0+vec3(0.0,0.33,0.66))), 0.75);
}
void main(){
  vec3 N = normalize(vN), V = normalize(vView), E = normalize(vEye), col;
  float nv = clamp(dot(N,V), 0.0, 1.0), lum = dot(vC, vec3(0.3333));
  // Eyes, cheeks and mouths stay as they are, whatever the body is made of.
  float body = smoothstep(0.22, 0.34, vG) * smoothstep(0.12, 0.24, lum) * (1.0 - smoothstep(1.34, 1.42, vG)*step(0.9, uMade.x));
  if(uMade.x > 0.5 && body > 0.01){
    // Foam: no shine at all. Light soaks in at the edge of the shadow, and the skin is full of tiny pores.
    float big = lump(vObj*9.0), fine = lump(vObj*31.0), pore = smoothstep(0.7, 0.86, lump(vObj*58.0));
    vec3 n = normalize(N + (vec3(fine, lump(vObj*31.0+9.0), 0.5)-0.5)*0.16);
    float w = clamp((dot(n, normalize(vec3(-0.5,0.78,0.55)))+0.6)/1.6, 0.0, 1.0);
    vec3 warm = vC*vC*vec3(1.0,0.86,0.82);
    col = mix(warm*0.62 + vC*0.12, vC*1.05, smoothstep(0.02, 0.92, w));
    col += warm*0.2*(1.0-w)*w*2.0;
    col *= 0.965 + 0.07*big; col *= 1.0 - 0.13*pore;
    col += (vC*0.4 + 0.2)*pow(1.0-nv, 3.0)*0.55; // the soft bloom round the outline
    // Pressed foam packs together: deeper in colour, never grey.
    float crease = smoothstep(0.35, 0.75, lump(vObj*vec3(5.0,9.0,5.0)+3.0));
    col = mix(col, col*vC*vec3(0.94,0.8,0.8), clamp(vPress*(0.3 + 0.2*crease), 0.0, 0.6));
    col = mix(shade(vC, N, V, 0.2), col, body);
  } else if(uMade.y > 0.5 && body > 0.01){
    // Gel: deep colour where it's thick, light gathered on the side away from the window, bubbles caught inside.
    vec3 deep = pow(max(vC, vec3(0.02)), vec3(1.0 + 0.75*nv)), R = reflect(-V, N);
    float through = pow(clamp(dot(N, normalize(vec3(0.55,-0.55,0.5))), 0.0, 1.0), 1.6), top = clamp(N.y*0.5+0.5, 0.0, 1.0);
    vec3 glow = min(vC*1.25 + 0.1, 1.15);
    col = mix(deep*(0.62+0.38*top), glow, 0.25*(1.0-nv) + 0.72*through);
    if(uGlitter > 0.0){ col += flakes(vObj-E*0.05, 19.0, 0.6, nv)*uGlitter; col += flakes(vObj-E*0.34, 13.0, 0.55, nv+0.4)*uGlitter*0.6; col += flakes(vObj-E*0.7, 9.0, 0.6, nv+0.8)*uGlitter*0.3; }
    else {
      vec3 g = (vObj-E*0.32)*4.6, cell = floor(g); float h = hash(cell);
      if(h > 0.72){ float rad = 0.1+0.2*fract(h*37.0), d = length(fract(g)-0.5)/rad; col += (smoothstep(1.0,0.86,d)*smoothstep(0.55,0.95,d)*0.3 + smoothstep(0.35,0.0,length(fract(g)-0.5-rad*vec3(-0.35,0.4,0.0))/rad)*0.5); }
    }
    vec2 w = vec2(dot(R, normalize(vec3(0.8,0.0,0.6)))+0.5, dot(R, normalize(vec3(-0.3,0.9,-0.1)))-0.55);
    float box = smoothstep(0.34,0.25,abs(w.x))*smoothstep(0.26,0.18,abs(w.y)), pane = smoothstep(0.02,0.045,abs(w.x))*smoothstep(0.015,0.035,abs(w.y));
    float dotl = pow(clamp(dot(R, normalize(vec3(-0.45,0.6,0.66))),0.0,1.0), 120.0), low = pow(clamp(dot(R, normalize(vec3(0.75,-0.35,0.5))),0.0,1.0), 22.0);
    col += box*pane*0.75 + dotl*0.9 + low*0.32 + pow(1.0-nv, 3.5)*vec3(0.55,0.6,0.7);
    col *= 1.0 - 0.1*vPress;
    col = mix(shade(vC, N, V, min(vG, 1.6)), col, body);
  } else if(uMade.z > 0.5 && body > 0.01){
    // Plush: fibres that catch the light round the edge and lie flat where they're stroked.
    float f = lump(vObj*vec3(42.0,26.0,42.0)), g = lump(vObj*vec3(85.0,50.0,85.0)+5.0);
    vec3 n = normalize(N + (vec3(f, g, 0.5)-0.5)*0.75);
    float w = clamp((dot(n, normalize(vec3(-0.5,0.78,0.55)))+0.7)/1.7, 0.0, 1.0);
    col = mix(vC*vC*0.6 + vC*0.1, vC*1.02, w) * (0.86 + 0.28*f*g + 0.08*f);
    col += (vC*0.6+0.25)*pow(1.0-nv, 2.2)*(0.45 + 0.6*g)*0.7;
    col *= 1.0 - 0.22*vPress;
  } else {
    col = shade(vC, N, V, min(vG, 1.6));
    float matte = 1.0 - smoothstep(0.25, 0.75, vG);
    col *= 1.0 + matte * (hash(floor(vObj*46.0)) - 0.5) * 0.09;
    if(uGlitter > 0.0 && body > 0.01) col += (flakes(vObj, 14.0, 0.62, nv) + flakes(vObj-E*0.12, 10.0, 0.62, nv+0.5)*0.5)*uGlitter*0.8;
    col *= 1.0 - 0.2*vPress;
  }
  col *= mix(0.74, 1.0, smoothstep(0.0, 0.5, vH));
  gl_FragColor = vec4(col, uFade);
}`;

export function softMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uDentP: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
      uDentD: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uRad: { value: 0.6 }, uHeight: { value: 2 }, uSquash: { value: new THREE.Vector3(1, 1, 1) },
      uLean: { value: new THREE.Vector2() }, uJiggle: { value: 0 }, uPhase: { value: 0 }, uTime: { value: 0 }, uGlitter: { value: 0 }, uFade: { value: 1 }, uSlab: { value: 0 }, uMade: { value: new THREE.Vector4() },
    },
  });
}

// A damped spring. k is how fast it comes back, damp how much it wobbles.
export class Spring {
  constructor(value = 0, k = 140, damp = 9) { this.x = value; this.v = 0; this.to = value; this.k = k; this.damp = damp; }
  step(dt) {
    for (let left = Math.min(dt, 0.06); left > 0; left -= 0.016) {
      const h = Math.min(left, 0.016);
      this.v += ((this.to - this.x) * this.k - this.v * this.damp) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

export function shadowDisc(size = 2.6, strength = 0.5) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  grad.addColorStop(0, `rgba(40,12,60,${strength})`);
  grad.addColorStop(0.55, `rgba(40,12,60,${strength * 0.45})`);
  grad.addColorStop(1, 'rgba(40,12,60,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.005; mesh.renderOrder = -1;
  mesh.userData.dispose = () => { tex.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); };
  return mesh;
}

// How each stuff gives way and comes back. deep: how far a finger goes in. flat: how low a long hold squashes it.
// back and slow: the pull and the drag on the way back up; slow over back is about how many seconds it takes to rise.
export const MADE = {
  foam: { look: [1, 0, 0, 0], deep: 0.8, flat: 0.5, wide: 0.66, back: 5, slow: 10, body: 5, still: 10, jiggle: 0 },
  gel: { look: [0, 1, 0, 0], deep: 0.55, flat: 0.68, wide: 0.6, back: 95, slow: 4.6, body: 150, still: 4.6, jiggle: 0.075 },
  glitter: { look: [0, 1, 0, 0], deep: 0.6, flat: 0.64, wide: 0.62, back: 52, slow: 4.4, body: 95, still: 4.4, jiggle: 0.085 },
  plush: { look: [0, 0, 1, 0], deep: 0.5, flat: 0.72, wide: 0.7, back: 26, slow: 9, body: 45, still: 10, jiggle: 0.012 },
  rubber: { look: [0, 0, 0, 0], deep: 0.34, flat: 0.84, wide: 0.5, back: 170, slow: 12, body: 220, still: 10, jiggle: 0.025 },
};

// A squishy on the table: a geometry whose feet sit at y = 0, plus springs for every way it can move.
export class SoftBody {
  constructor(geometry, { glitter = 0, shadow = true, made = 'rubber' } = {}) {
    this.made = MADE[made] || MADE.rubber; this.kind = made;
    this.group = new THREE.Group();
    this.material = softMaterial();
    this.material.uniforms.uHeight.value = geometry.userData.height || 2;
    this.material.uniforms.uGlitter.value = glitter;
    this.material.uniforms.uMade.value.set(...this.made.look);
    // Flat things, like a slice of toast, dent and lean but stay slices: a smaller hollow, no deeper than they are.
    geometry.computeBoundingBox();
    const size = geometry.boundingBox.getSize(new THREE.Vector3());
    this.flat = Math.min(1, Math.max(0, (0.72 - size.z / Math.min(size.x, size.y)) / 0.2));
    if (this.flat) this.made = { ...this.made, deep: this.made.deep + (Math.min(this.made.deep, size.z * 0.3) - this.made.deep) * this.flat, flat: this.made.flat + (0.86 - this.made.flat) * this.flat * (this.made.flat < 0.86 ? 1 : 0), wide: this.made.wide + (Math.min(this.made.wide, 0.44) - this.made.wide) * this.flat };
    this.material.uniforms.uRad.value = this.made.wide;
    this.material.uniforms.uSlab.value = this.flat;
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    if (shadow) { this.shadow = shadowDisc((geometry.userData.width || 2) * 1.55); this.group.add(this.shadow); }
    this.sy = new Spring(1, 190, 7.5); this.sx = new Spring(1, 190, 8);
    this.leanX = new Spring(0, 90, 6); this.leanZ = new Spring(0, 90, 6);
    this.dents = [0, 1, 2].map(() => ({ on: null, x: new Spring(0, 260, 11), y: new Spring(0, 260, 11), z: new Spring(0, 260, 11), bulge: 0.3 }));
    this.ray = new THREE.Raycaster();
    this.time = Math.random() * 10;
    this.breathe = 1;
    this.jiggle = 0;
    this.sphere = new THREE.Sphere();
  }
  // Where a finger lands, in the toy's own space. Null when it misses.
  hit(ndc, camera) {
    this.ray.setFromCamera(ndc, camera);
    const found = this.ray.intersectObject(this.mesh, false)[0];
    if (!found) return null;
    const point = this.mesh.worldToLocal(found.point.clone());
    return { point, normal: found.face.normal.clone() };
  }
  press(id, hit) {
    // the flattest free hollow, so one still rising is left to finish
    const size = (d) => Math.hypot(d.x.x, d.y.x, d.z.x);
    const dent = this.dents.filter((d) => !d.on).sort((a, b) => size(a) - size(b))[0] || this.dents[0];
    for (const axis of [dent.x, dent.y, dent.z]) { axis.k = 260; axis.damp = 11; }
    const u = this.material.uniforms, i = this.dents.indexOf(dent);
    u.uDentP.value[i].copy(hit.point);
    dent.on = { id, n: hit.normal, dx: 0, dy: 0, held: 0 };
    dent.bulge = this.kind === 'foam' ? 0.12 : 0.3;
    for (const axis of [this.sy, this.sx]) { axis.k = 190; axis.damp = 12; }
    this.sy.v -= 0.9;
  }
  // dx, dy are how far the finger has moved since it landed, in world units on screen.
  drag(id, dx, dy) {
    const dent = this.dents.find((d) => d.on && d.on.id === id);
    if (dent) { dent.on.dx = dx; dent.on.dy = dy; }
  }
  // The longer it's held, the further it goes down. Two fingers go further still.
  squeeze(dt) {
    let hard = 0, dx = 0, dy = 0;
    const turn = this.group.rotation.y, c = Math.cos(turn), s = Math.sin(turn), m = this.made;
    for (const dent of this.dents) {
      if (!dent.on) continue;
      const o = dent.on;
      o.held += dt;
      const press = 0.34 + 0.66 * (1 - Math.exp(-o.held * 1.7)), far = Math.hypot(o.dx, o.dy), cap = Math.min(1, 0.6 / (far || 1)), ease = Math.min(0.6, far);
      const into = -m.deep * press * (1 - ease);
      dent.x.to = o.n.x * into + o.dx * cap * c;
      dent.y.to = o.n.y * into + o.dy * cap;
      dent.z.to = o.n.z * into + o.dx * cap * s;
      hard = Math.min(1.25, hard + press * 0.8); dx += o.dx; dy += o.dy;
    }
    this.hard = hard;
    this.sy.to = Math.max(m.flat * 0.86, 1 - (1 - m.flat) * hard + Math.max(-0.2, Math.min(0.26, dy * 0.15)));
    this.sx.to = 1 + (1 - this.sy.to) * 0.42;
    this.leanX.to = Math.max(-0.35, Math.min(0.35, dx * 0.17));
  }
  release(id) {
    const m = this.made;
    for (const dent of this.dents) {
      if (!dent.on || (id != null && dent.on.id !== id)) continue;
      dent.on = null;
      dent.x.to = dent.y.to = dent.z.to = 0;
      for (const axis of [dent.x, dent.y, dent.z]) { axis.k = m.back; axis.damp = m.slow; axis.v *= 0.3; }
    }
    if (this.held()) return;
    for (const axis of [this.sy, this.sx]) { axis.k = m.body; axis.damp = m.still; axis.to = 1; }
    this.leanX.to = 0; this.leanZ.to = 0;
    this.jiggle = m.jiggle * (0.5 + (this.hard || 0));
  }
  // How far it still is from its own shape, 0 when it has finished rising.
  sunk() { return Math.max(0, 1 - this.sy.x); }
  held() { return this.dents.some((d) => d.on); }
  bounce(power = 1) {
    if (!this.held()) for (const axis of [this.sy, this.sx]) { axis.k = 170; axis.damp = this.kind === 'foam' ? 12 : 7.5; axis.to = 1; }
    this.sy.v -= 2.6 * power; this.sx.v += 1.6 * power; this.jiggle = Math.min(0.07, this.made.jiggle * 0.8 * power);
  }
  step(dt) {
    this.time += dt;
    if (this.held()) this.squeeze(dt);
    const u = this.material.uniforms;
    this.dents.forEach((d, i) => u.uDentD.value[i].set(d.x.step(dt), d.y.step(dt), d.z.step(dt), d.bulge));
    const breath = Math.sin(this.time * 2.1) * 0.012 * this.breathe;
    const y = this.sy.step(dt) + breath, x = this.sx.step(dt) - breath * 0.5;
    u.uSquash.value.set(x, y, x);
    u.uLean.value.set(this.leanX.step(dt), this.leanZ.step(dt));
    u.uTime.value = this.time;
    this.jiggle *= Math.exp(-dt * 4.5);
    u.uJiggle.value = this.jiggle;
    u.uPhase.value = (this.time * 26) % (Math.PI * 2);
    if (this.shadow) this.shadow.scale.setScalar(x * (1 + (1 - y) * 0.4));
  }
  dispose() {
    this.group.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    if (this.shadow) this.shadow.userData.dispose();
  }
}
