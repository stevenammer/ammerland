// Draws the goo: one flat sheet lifted into shape, lit like wet slime, matte butter, cloud, jelly or pearl.
import { THREE, SHADE } from '../squish3d/soft.js';
import { Goo, SIZES, SPAN, RADIUS, OLD_SPAN, DARK, toColor, toPaint } from './goo.js';
export { RADIUS };

// Skin of each kind: gloss, matte, see-through, pearl, how much depth of colour, and grain.
const SKIN = {
  glossy: [1.3, 0, 0.12, 0, 0.55, 0],
  butter: [0.42, 0.75, 0, 0, 0.15, 0.25],
  cloud: [0, 1, 0, 0, 0.1, 1],
  jelly: [1.5, 0, 0.9, 0, 1, 0],
  crunchy: [1.25, 0, 0.35, 0, 0.6, 0],
  mermaid: [1.5, 0, 0, 1, 0.4, 0],
};

const PUFFS = `
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// Round puffs that melt into each other: how high they stand (z) and how steeply they rise (xy).
vec3 puffs(vec2 p){
  vec2 i = floor(p), f = fract(p); float all = 0.0; vec2 lean = vec2(0.0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g = vec2(float(x),float(y)), o = f - g - 0.15 - 0.7*vec2(hash(i+g), hash(i+g+7.3));
    float w = exp(-dot(o,o)*5.5) * (0.75+0.5*hash(i+g+3.1)); all += w; lean -= o*w;
  }
  all += 0.02;
  return vec3(lean*2.0/all, 1.0 + log(all)/5.5);
}
`;
const VERT = `
attribute float aC, aL, aR, aU, aD, bC, bL, bR, bU, bD, aShade; uniform float uTurn, uStep, uPuff;
varying vec3 vN, vView, vAt, vN0; varying float vH, vShade, vNest;
${PUFFS}void main(){
  // The surface is worked out every other frame; in between it's drawn half way there.
  float high = mix(aC, bC, uTurn), l = mix(aL, bL, uTurn), r = mix(aR, bR, uTurn), u = mix(aU, bU, uTurn), d = mix(aD, bD, uTurn);
  vec3 puff = vec3(0.0); vNest = 1.0;
  if(uPuff > 0.0){
    vec3 a = puffs(position.xz*2.7), b = puffs(position.xz*5.6+4.0);
    puff = vec3(a.xy*2.7*0.2 + b.xy*5.6*0.055, a.z*0.2 + b.z*0.055);
    vNest = clamp((a.z-0.55)*1.9, 0.0, 1.0)*0.75 + clamp((b.z-0.5)*1.8, 0.0, 1.0)*0.25;
    // The outline goes in and out with the puffs as well.
    high += clamp((a.z-0.9)*0.16, -0.05, 0.022)*(1.0-smoothstep(0.05, 0.4, high));
  }
  // Just outside the rim the sheet dips under the plate, so the edge is a smooth line and not a row of steps.
  float y = sign(high)*sqrt(abs(high)*(abs(high)+0.32));
  // The slope of the thickness, steepened the way the height is: smooth right up to the rim.
  float e = max(high, 0.012), up = uStep*(e+0.16)/sqrt(e*(e+0.32));
  float on = smoothstep(0.0, 0.3, high)*step(0.001, uPuff);
  y += puff.z*on;
  // Leaning at most so far, so the sides stay soft.
  vec2 slope = vec2((l-r), (u-d))*up; slope /= 1.0 + length(slope)*0.45*step(0.001, uPuff);
  vec3 n = normalize(vec3(slope.x - puff.x*on, 1.0, slope.y - puff.y*on)), p = vec3(position.x, y, position.z);
  vec4 mv = modelViewMatrix*vec4(p, 1.0);
  vN0 = n; vN = normalMatrix*n; vView = -mv.xyz; vAt = p; vH = high; vShade = aShade;
  gl_Position = projectionMatrix*mv;
}`;
const FRAG = `
precision highp float;
uniform sampler2D uPaint; uniform float uTime, uGlitter, uShow, uDot; uniform vec4 uSkin; uniform vec2 uMore;
varying vec3 vN, vView, vAt, vN0; varying float vH, vShade, vNest;
${SHADE}
${PUFFS}float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x), mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x), f.y); }
void main(){
  float gloss = uSkin.x, matte = uSkin.y, clear = uSkin.z, pearl = uSkin.w, deep = uMore.x, grain = uMore.y;
  float shadow = vShade*0.42*uShow, nest = vNest;
  // The rim is one clean line, as wide as a pixel.
  float wide = max(fwidth(vH), 0.0006);
  float body = smoothstep(0.0, wide*1.4, vH);
  // A cloud's edge is fuzz. The table never moves on the screen, so the fuzz can be laid out there, the same size all round.
  if(grain > 0.5) body = smoothstep(0.0, 0.022, vH - 0.016*soft(gl_FragCoord.xy*0.13/uDot) - 0.012*soft(gl_FragCoord.xy*0.31/uDot))*step(0.002, vH);
  if(body + shadow < 0.004) discard;
  vec3 N = normalize(vN), V = normalize(vView);
  vec4 paint = texture2D(uPaint, vAt.xz/${SPAN.toFixed(2)}+0.5);
  vec3 soak = paint.rgb*${DARK.toFixed(1)};
  float thick = clamp(vH*1.7, 0.0, 1.7);
  vec3 base = exp(-soak*mix(1.0, 0.45+0.6*thick, deep));
  float mid = dot(base, vec3(0.3333)), now = max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b));
  base = clamp(mid + (base-mid)*clamp(paint.a/max(now,0.02), 1.0, 1.9), 0.0, 1.0);
  float pale = smoothstep(0.8, 1.0, mid);
  base = mix(base, base*vec3(0.88,0.9,0.96), pale);
  if(grain > 0.0){
    if(grain > 0.5){
      base = mix(base, vec3(1.0), 0.34);
      vec2 on = vAt.xz + vec2(vAt.y*0.7, vAt.y);
      // Up the steep sides the puffs go on, seen from the front.
      float side = smoothstep(0.8, 0.45, vN0.y);
      if(side > 0.0){ vec3 q = puffs(vec2(vAt.x+vAt.z*0.35, vAt.y*1.25)*3.4+9.0); N = normalize(N + side*vec3(-q.x*0.75, -q.y*0.75, 0.0)); nest = mix(nest, clamp((q.z-0.55)*1.9, 0.0, 1.0), side); }
      N = normalize(N + (vec3(soft(on*30.0), 0.5, soft(on.yx*30.0+3.0))-0.5)*0.3);
    } else {
      float g = soft(vAt.xz*46.0)*0.6 + hash(floor(vAt.xz*150.0))*0.4;
      base *= 1.0 + (g-0.5)*0.22*grain;
      N = normalize(N + (vec3(soft(vAt.xz*38.0+7.0), 0.5, soft(vAt.zx*38.0+3.0))-0.5)*0.5*grain);
    }
  }
  if(pearl > 0.0){
    float t = dot(N,V)*2.3 + soft(vAt.xz*2.2)*0.9;
    base = mix(base, base*0.62 + 0.42*(0.5+0.5*cos(6.283*(t+vec3(0.0,0.33,0.62)))), 0.55*pearl);
  }
  vec3 col = shade(base, N, V, gloss);
  float nv = clamp(dot(N,V), 0.0, 1.0), rim = (1.0-nv)*(1.0-nv);
  // Soft things scatter light instead of shining: lift the dark side, dust the edges.
  col = mix(col, base*(0.62+0.42*clamp(N.y*0.7+0.3,0.0,1.0)) + base*rim*0.35, matte*0.8);
  if(grain > 0.5){
    // Air and light all through it: bright on top, never dark, with soft tinted hollows between the puffs.
    float lit = clamp(dot(N, normalize(vec3(-0.4,0.8,0.5)))*0.55+0.5, 0.0, 1.0);
    vec3 hollow = base*base*0.6 + base*0.32 + vec3(0.02,0.02,0.07);
    col = mix(hollow, base*0.95 + 0.09, lit*(0.55+0.45*nest));
    col += (base*0.35+0.3)*rim*0.5;
  }
  // Clear goo glows from inside: light comes in at the top left and gathers at the far side.
  col = mix(col, base*1.12 + 0.1*base*base, clear*clamp(0.55-0.5*N.y+0.5*max(0.0,dot(N,vec3(0.5,-0.1,0.62))), 0.0, 0.7));
  // Light comes up through thin goo from the plate underneath.
  float thin = 1.0-smoothstep(0.0, 0.5, vH);
  col = mix(col, base*0.75+0.32, thin*0.5*(1.0-matte*0.6));
  col *= mix(grain > 0.5 ? 0.93 : 0.82, 1.0, smoothstep(0.0, 0.32, vAt.y));
  if(uGlitter > 0.0){
    vec2 g = vAt.xz*26.0, cell = floor(g); float h = hash(cell);
    if(h > 0.5){
      float tw = pow(abs(sin(uTime*1.6 + h*90.0 + nv*13.0)), 8.0);
      float d = length(fract(g)-0.35-0.3*vec2(hash(cell+3.0),hash(cell+9.0)));
      col += (0.25+tw) * smoothstep(0.2,0.05,d) * mix(vec3(1.0), 0.6+0.4*cos(6.28*(h*9.0+vec3(0.0,0.33,0.66))), 0.75);
    }
  }
  float a = mix(1.0, clamp(0.5 + 0.3*thick + rim*0.6 + dot(col-base,vec3(0.4)), 0.0, 1.0), clear);
  a = mix(a, a*0.86, thin*(1.0-matte));
  a *= body*uShow;
  float all = a + shadow*(1.0-a);
  gl_FragColor = vec4(mix(vec3(0.2,0.06,0.28), col, a/max(all,0.001)), all);
}`;

const BUSY = 3; // milliseconds a frame the goo may take, of the 16 there are
const BUBBLES = 16;
const BUBBLE_VERT = `
varying vec3 vN, vView;
void main(){ vec4 mv = modelViewMatrix*instanceMatrix*vec4(position,1.0); vN = normalMatrix*mat3(instanceMatrix)*normal; vView = -mv.xyz; gl_Position = projectionMatrix*mv; }`;
const BUBBLE_FRAG = `
precision highp float; varying vec3 vN, vView;
void main(){
  vec3 N = normalize(vN), V = normalize(vView); float nv = clamp(dot(N,V),0.0,1.0), rim = pow(1.0-nv, 2.2);
  vec3 R = reflect(-V,N);
  float spot = smoothstep(0.955,0.985,dot(R,normalize(vec3(-0.45,0.72,0.53)))) + 0.5*smoothstep(0.93,0.99,dot(R,normalize(vec3(0.6,0.35,0.7))));
  vec3 film = 0.72+0.28*cos(6.283*(nv*1.3+vec3(0.0,0.33,0.66)));
  gl_FragColor = vec4(mix(film, vec3(1.0), spot), clamp(0.1+rim*0.75+spot, 0.0, 0.96));
}`;

export class Slime {
  constructor(kind = 'glossy') {
    // It starts on whatever sheet this tablet managed last time.
    let level = 0;
    try { level = Math.min(SIZES.length - 1, Math.max(0, Number(sessionStorage.getItem('slime3d.level')) || 0)); } catch (e) { /* the finest, then */ }
    this.level = level; this.cost = 0; this.timed = 0;
    this.goo = new Goo(kind, SIZES[level]);
    this.geo = new THREE.BufferGeometry();
    this.texture = null;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true,
      uniforms: { uPaint: { value: null }, uStep: { value: 1 }, uPuff: { value: 0 }, uDot: { value: 1 }, uTime: { value: 0 }, uGlitter: { value: 0 }, uShow: { value: 1 }, uTurn: { value: 0 }, uSkin: { value: new THREE.Vector4() }, uMore: { value: new THREE.Vector2() } },
    });
    this.cloth();
    this.mesh = new THREE.Mesh(this.geo, this.material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
    this.group = new THREE.Group(); this.skin = new THREE.Group();
    this.skin.add(this.mesh); this.group.add(this.skin);
    // Air caught inside, waiting to be popped.
    this.bubbles = [];
    this.domes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: BUBBLE_VERT, fragmentShader: BUBBLE_FRAG, transparent: true, depthWrite: false }), BUBBLES);
    this.domes.count = 0; this.domes.frustumCulled = false; this.domes.renderOrder = 3;
    this.skin.add(this.domes);
    this.dummy = new THREE.Object3D(); this.up = new THREE.Vector3(0, 1, 0); this.n = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    this.wobble = 0; this.wobbleV = 0; this.time = 0; this.poured = 1; this.moved = true; this.air = 4;
    this.half = false; this.owed = 0; this.lapse = 0;
    this.setKind(kind);
    this.refresh();
  }
  // The sheet that's drawn, one point for each square of goo.
  cloth() {
    const { N, M, CELL } = this.goo, n = N * N, at = new Float32Array(n * 3), idx = new Uint16Array((N - 1) * (N - 1) * 6), geo = this.geo;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 3; at[k] = (i + 0.5) * CELL - SPAN / 2; at[k + 2] = (j + 0.5) * CELL - SPAN / 2; }
    // Back to front, so the near side is always painted over the far side.
    for (let j = 0, o = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + N; idx[o++] = a; idx[o++] = b; idx[o++] = a + 1; idx[o++] = a + 1; idx[o++] = b; idx[o++] = b + 1; }
    geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
    // Two copies of the surface, before and after, filled in turn. Each point also reads its four neighbours
    // out of the same numbers, a step to the side, so the graphics chip works out the slopes.
    this.pages = ['a', 'b'].map((name) => {
      const data = new THREE.InterleavedBuffer(new Float32Array(n + 2 * N), 1).setUsage(THREE.DynamicDrawUsage);
      for (const [side, off] of [['C', N], ['L', N - 1], ['R', N + 1], ['U', 0], ['D', 2 * N]]) geo.setAttribute(name + side, new THREE.InterleavedBufferAttribute(data, 1, off));
      return { data, late: null };
    });
    this.page = 0; this.dim = false; this.dusk = null;
    this.shade = new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aShade', this.shade);
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.texture = new THREE.DataTexture(this.goo.bytes, M, M, THREE.RGBAFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.material.uniforms.uPaint.value = this.texture; this.material.uniforms.uStep.value = 0.5 / CELL;
  }
  // Watches how long the goo really takes to work out, and goes to a coarser sheet if that's too long.
  // Making the picture smaller wouldn't help with this part.
  pace(ms) {
    this.cost += ms;
    if (++this.timed < 24) return;
    const each = this.cost / this.timed;
    this.cost = this.timed = 0; this.each = each;
    // Twice running, so one hiccup or the first cold start doesn't count.
    this.late = each > BUSY ? (this.late || 0) + 1 : 0;
    if (this.late > 1 && this.level < SIZES.length - 1) { this.late = 0; this.coarser(); }
  }
  coarser() {
    if (!this.goo.resize(SIZES[this.level + 1])) return;
    this.level++;
    try { sessionStorage.setItem('slime3d.level', this.level); } catch (e) { /* works it out again next time */ }
    this.geo.dispose(); this.texture.dispose();
    this.geo = new THREE.BufferGeometry(); this.mesh.geometry = this.geo;
    this.cloth(); this.half = false; this.refresh();
  }
  // Both copies at once, for a sudden change.
  refresh() { const N = this.goo.N, all = [2, N - 3, 2, N - 3]; this.goo.skin(); this.goo.lit = all; this.upload(); this.goo.lit = all; this.upload(); this.material.uniforms.uTurn.value = this.page; }
  setKind(kind) {
    this.kind = SKIN[kind] ? kind : 'glossy';
    this.goo.setKind(this.kind);
    const s = SKIN[this.kind], u = this.material.uniforms;
    u.uSkin.value.set(s[0], s[1], s[2], s[3]); u.uMore.value.set(s[4], s[5]); u.uPuff.value = this.kind === 'cloud' ? 1 : 0;
  }
  setGlitter(on) { this.material.uniforms.uGlitter.value = on ? 1 : 0; }
  // ---- fingers ----
  // Where a finger meets the goo. Walks down the ray until it goes under the skin.
  hit(ndc, camera) {
    this.ray.setFromCamera(ndc, camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction, goo = this.goo;
    let from = (1.5 - o.y) / d.y, to = -o.y / d.y;
    const flat = [o.x + d.x * to, o.z + d.z * to];
    for (let i = 0, step = (to - from) / 26, t = from; i <= 26; i++, t += step) {
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (Math.abs(x) > SPAN / 2 || Math.abs(z) > SPAN / 2) continue;
      const y = goo.high(x, z);
      if (y > 0.03 && o.y + d.y * t <= y) return { x, z, y, flat };
    }
    return null;
  }
  press(id, x, z, how) { this.goo.press(id, x, z, how); if (how !== 'stir') this.wobbleV -= 0.35; }
  move(id, x, z) { return this.goo.move(id, x, z); }
  release(id) {
    const f = this.goo.fingers.get(id), did = this.goo.release(id);
    if (did === 'fold') {
      // Folding traps air.
      this.wobbleV -= 1.2;
      const last = this.goo.lastFold;
      if (last) for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) this.bubble(last.mx + last.nx * (0.2 + Math.random() * last.amount * 0.4) + (Math.random() - 0.5) * last.nz * 1.6, last.mz + last.nz * (0.2 + Math.random() * last.amount * 0.4) + (Math.random() - 0.5) * last.nx * 1.6);
    } else if (f && did === 'pull') this.wobbleV += Math.min(0.9, f.far * 0.4) * (this.goo.is.spring > 20 ? 1 : 0.2);
    return did;
  }
  releaseAll() { this.goo.releaseAll(); }
  // ---- air ----
  bubble(x, z, size = 0.09 + Math.random() * 0.13) {
    if (this.bubbles.length >= BUBBLES || this.goo.at(this.goo.h, x, z) < 0.16) return false;
    if (this.bubbles.some((b) => Math.hypot(b.x - x, b.z - z) < b.size + size)) return false;
    this.bubbles.push({ x, z, size, r: 0, wait: Math.random() * 0.5 });
    return true;
  }
  // Pops whichever bubble is under the finger, and says how big it was.
  popAt(x, z, reach = 0.1) {
    const i = this.bubbles.findIndex((b) => b.r > 0.03 && Math.hypot(b.x - x, b.z - z) < b.r + reach);
    if (i < 0) return null;
    const [b] = this.bubbles.splice(i, 1);
    this.goo.dent(b.x, b.z, b.r * 1.1, 0.4);
    this.wobbleV -= b.size;
    return b;
  }
  // ---- colour ----
  fill(hex) { this.goo.fill(hex); }
  // The colours as a small picture, laid out just as the older version saved them.
  texData() {
    const S = 96, c = document.createElement('canvas'); c.width = c.height = S;
    const { M } = this.goo, g = c.getContext('2d'), img = g.createImageData(S, S);
    let paint = this.goo.paint;
    if (this.goo.pours.length) { paint = paint.slice(); for (const q of this.goo.pours) { this.goo.tint(q, 1, paint); this.goo.blot(q, 1, paint); } }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = ((i + 0.5) / S - 0.5) * OLD_SPAN, z = ((j + 0.5) / S - 0.5) * OLD_SPAN;
      const k = (Math.floor((z / SPAN + 0.5) * M) * M + Math.floor((x / SPAN + 0.5) * M)) * 4, q = toColor(paint, k), o = (j * S + i) * 4;
      img.data[o] = q[0] * 255; img.data[o + 1] = q[1] * 255; img.data[o + 2] = q[2] * 255; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/jpeg', 0.85);
  }
  loadTex(url) {
    const img = new Image();
    this.loading = url;
    img.onload = () => {
      this.loading = null;
      const { M } = this.goo, c = document.createElement('canvas'); c.width = c.height = M;
      const g = c.getContext('2d', { willReadFrequently: true }), size = (OLD_SPAN / SPAN) * M, edge = (M - size) / 2;
      // Stretched to the corners first, so there's colour under the very rim too.
      g.drawImage(img, 0, 0, M, M); g.drawImage(img, edge, edge, size, size);
      const d = g.getImageData(0, 0, M, M).data, P = this.goo.paint;
      for (let k = 0; k < P.length; k += 4) toPaint(d[k] / 255, d[k + 1] / 255, d[k + 2] / 255, P, k);
      this.goo.inkAll(); this.refresh();
    };
    img.onerror = () => { this.loading = null; };
    img.src = url;
  }
  // ---- every frame ----
  step(dt) {
    this.time += dt;
    this.material.uniforms.uTime.value = this.time;
    const h = Math.min(dt, 0.03), loose = this.goo.is.spring > 100 ? 2.6 : this.goo.is.spring > 20 ? 5 : 12;
    this.wobbleV += (-this.wobble * 130 - this.wobbleV * loose) * h;
    this.wobble += this.wobbleV * h;
    if (this.poured < 1) this.poured = Math.min(1, this.poured + dt * 1.1);
    const grow = 1 - Math.pow(1 - this.poured, 3), breath = Math.sin(this.time * 1.6) * 0.012;
    const sy = 1 + this.wobble * 0.5 + breath, sx = 1 - this.wobble * 0.14 - breath * 0.4;
    this.skin.scale.set(sx * grow, sy * (0.25 + 0.75 * grow), sx * grow);
    // Half the work in this frame and half in the next.
    const turn = this.material.uniforms.uTurn;
    this.owed += dt; this.moved = false;
    let snapped = 0;
    const from = performance.now();
    if (!this.half) {
      turn.value = this.page;
      if (this.goo.think(Math.min(0.06, this.owed))) { this.half = true; snapped = this.goo.snapped; }
      this.lapse = this.owed; this.owed = 0;
    } else { this.half = false; this.moved = true; this.goo.finish(); this.upload(); turn.value = 0.5; }
    // Timed only under a finger: settling by itself is lighter, and would make a slow tablet look quick.
    if (this.goo.fingers.size) this.pace(performance.now() - from);
    this.stepBubbles(dt);
    return snapped;
  }
  // Whatever the finger did since the last frame, done now.
  catchUp() {
    if (this.half) { this.half = false; this.goo.finish(); this.upload(); }
    if (this.goo.think(1 / 40)) { this.goo.finish(); this.upload(); }
    this.owed = 0; this.moved = true;
  }
  stepBubbles(dt) {
    this.air -= dt;
    // One rises by itself now and then, so there's nearly always something to pop.
    if (this.air < 0) { this.air = 5 + Math.random() * 5; if (this.bubbles.length < 4) { const a = Math.random() * 6.28, r = Math.random() * 1.1; this.bubble(this.goo.cx + Math.cos(a) * r, this.goo.cz + Math.sin(a) * r); } }
    const d = this.dummy, goo = this.goo;
    let n = 0;
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (b.wait > 0) { b.wait -= dt; continue; }
      b.r += (b.size - b.r) * Math.min(1, dt * 1.6);
      if (this.moved) { b.x += goo.at(goo.u, b.x, b.z) * this.lapse; b.z += goo.at(goo.w, b.x, b.z) * this.lapse; }
      const [x, z] = goo.folded(b.x, b.z);
      if (goo.at(goo.h, x, z) < 0.05) { this.bubbles.splice(i, 1); continue; }
      this.normal(x, z);
      d.position.set(x, goo.high(x, z) - b.r * 0.12, z); d.quaternion.setFromUnitVectors(this.up, this.n);
      const wob = 1 + Math.sin(this.time * 5 + b.size * 90) * 0.03;
      d.scale.set(b.r * wob, b.r * 0.78 / wob, b.r * wob); d.updateMatrix();
      this.domes.setMatrixAt(n++, d.matrix);
    }
    this.domes.count = n;
    if (n) this.domes.instanceMatrix.needsUpdate = true;
  }
  normal(x, z) { return this.goo.lean(x, z, this.n); }
  upload() {
    this.page = 1 - this.page;
    const g = this.goo, { N } = g, page = this.pages[this.page], other = this.pages[1 - this.page], [q0, q1, q2, q3] = g.lit;
    // This copy also missed whatever went into the other one last time.
    const p = page.late || g.lit, i0 = Math.min(p[0], q0), i1 = Math.max(p[1], q1), j0 = Math.min(p[2], q2), j1 = Math.max(p[3], q3);
    other.late = g.lit.slice();
    const from = j0 * N, to = (j1 + 1) * N, data = page.data;
    data.array.set(g.d.subarray(from, to), from + N);
    // Only the rows that changed go to the graphics chip.
    data.updateRange.offset = from + N; data.updateRange.count = to - from; data.needsUpdate = true;
    // The shadow it drops on the plate, slid away from the light. Only worked out where the plate can be seen.
    const S = this.shade.array, d = g.d, wide = this.dusk ? [Math.min(this.dusk[0], q0), Math.max(this.dusk[1], q1), Math.min(this.dusk[2], q2), Math.max(this.dusk[3], q3)] : g.lit;
    // Every other time: a soft shadow half a blink late can't be seen.
    if ((this.dim = !this.dim)) this.shadeIn(S, d, N, wide); else this.dusk = wide;
    const [, , z0, z1] = g.box;
    this.geo.setDrawRange(z0 * (N - 1) * 6, (Math.min(N - 1, z1 + 1) - z0) * (N - 1) * 6);
    if (g.dry()) this.texture.needsUpdate = true;
  }
  shadeIn(S, d, N, [q0, q1, q2, q3]) {
    this.dusk = null;
    const l = Math.max(4, q0 - 3), r = Math.min(N - 3, q1 + 3), t = Math.max(4, q2 - 3), u = Math.min(N - 4, q3 + 3);
    for (let j = t; j <= u; j++) for (let k = j * N + l, end = j * N + r; k <= end; k++) {
      // Under the goo it's simply dark, and it gets there smoothly, so no step shows through a clear one.
      const h = d[k];
      if (h > 0.12) { S[k] = 1; continue; }
      let v = 0;
      for (let q = k - 3 * N - 3; q <= k + N; q += 2 * N) { const a = d[q], b = d[q + 2], c = d[q + 4]; if (a > 0) v += a; if (b > 0) v += b; if (c > 0) v += c; }
      v = v > 1.6 ? 1 : v * 0.62;
      S[k] = h > 0 ? v + (1 - v) * h / 0.12 : v;
    }
    this.shade.updateRange.offset = t * N; this.shade.updateRange.count = Math.max(0, u - t + 1) * N; this.shade.needsUpdate = true;
  }
  dispose() {
    this.group.removeFromParent();
    this.geo.dispose(); this.material.dispose(); this.texture.dispose();
    this.domes.geometry.dispose(); this.domes.material.dispose(); this.domes.dispose();
  }
}
