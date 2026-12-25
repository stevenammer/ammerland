// Sparkle bursts and confetti: one points cloud, no garbage while it runs.
import { THREE } from './soft.js';

export function makeSparks(scene, max = 220) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), size = new Float32Array(max), vel = new Float32Array(max * 3), life = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: 'attribute vec3 color; attribute float aSize; uniform float uScale; varying vec3 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSize*uScale/-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'precision highp float; varying vec3 vC; void main(){ vec2 p=gl_PointCoord-0.5; float star=max(smoothstep(0.5,0.15,length(p*vec2(1.0,5.0))), smoothstep(0.5,0.15,length(p*vec2(5.0,1.0)))); float a=max(star, smoothstep(0.3,0.18,length(p))); if(a<0.03) discard; gl_FragColor=vec4(vC, a); }',
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 5;
  scene.add(points);
  let next = 0, alive = 0;
  const colors = ['#ff4fa3', '#ffd21f', '#31d0ff', '#8ee53f', '#a24dff', '#ffffff', '#ff8a3d'].map((c) => new THREE.Color(c));
  return {
    burst(x, y, z, n = 40, speed = 3, scale = 0.16) {
      for (let i = 0; i < n; i++) {
        const k = next; next = (next + 1) % max;
        const a = Math.random() * Math.PI * 2, b = Math.random() * 2 - 1, s = speed * (0.4 + Math.random() * 0.6), r = Math.sqrt(1 - b * b);
        pos.set([x, y, z], k * 3);
        vel.set([Math.cos(a) * r * s, b * s + speed * 0.5, Math.sin(a) * r * s * 0.6], k * 3);
        const c = colors[(Math.random() * colors.length) | 0];
        col.set([c.r, c.g, c.b], k * 3);
        life[k] = 0.7 + Math.random() * 0.7;
        size[k] = scale * (0.5 + Math.random());
      }
      alive = 1.6;
    },
    step(dt) {
      if (alive <= 0) { points.visible = false; return; }
      alive -= dt; points.visible = true;
      for (let k = 0; k < max; k++) {
        if (life[k] <= 0) { size[k] = 0; continue; }
        life[k] -= dt;
        vel[k * 3 + 1] -= 5 * dt;
        for (let j = 0; j < 3; j++) { vel[k * 3 + j] *= 1 - dt * 1.4; pos[k * 3 + j] += vel[k * 3 + j] * dt; }
        if (life[k] < 0.3) size[k] *= 1 - dt * 6;
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.aSize.needsUpdate = true;
    },
    resize(px) { mat.uniforms.uScale.value = px; },
  };
}
