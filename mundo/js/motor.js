// Motor gráfico: escena three.js, material con luz de sol/lámparas, cielo día-noche, nubes.
import * as THREE from 'three';
import { crearAtlas } from './bloques.js';
export { THREE };
THREE.ColorManagement.enabled = false;   // colores tal cual (estilo pixel), sin conversión

export const lienzo = document.getElementById('c');
export const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
render.outputColorSpace = THREE.LinearSRGBColorSpace;
const movil = matchMedia('(pointer:coarse)').matches;
render.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.5 : 2));
export const escena = new THREE.Scene();
export const camara = new THREE.PerspectiveCamera(70, 1, 0.08, 600);
escena.add(camara);

export let atlas = null;
export const U = { uDia: { value: 1 }, uNiebla: { value: new THREE.Color(0x9ec9ff) }, uLejos: { value: 90 }, uTiempo: { value: 0 }, uMapa: { value: null }, uVacio: { value: 0 } };

const VS = `attribute vec3 luz; varying vec2 vUv; varying vec3 vL; varying float vD; varying vec3 vP;
uniform float uTiempo;
void main(){ vUv = uv; vL = luz; vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FS = (agua) => `uniform sampler2D uMapa; uniform float uDia; uniform vec3 uNiebla; uniform float uLejos; uniform float uVacio;
uniform float uTiempo; varying vec2 vUv; varying vec3 vL; varying float vD; varying vec3 vP;
float curva(float l){ return pow(0.8, (1.0 - l) * 15.0); }
void main(){ vec4 t = texture2D(uMapa, vUv); ${agua ? '' : 'if (t.a < 0.5) discard;'}
  float s = curva(vL.x) * uDia; float b = curva(vL.y);
  vec3 col = t.rgb * (max(s, 0.035) + b * vec3(1.0, 0.85, 0.75)) * vL.z;
  ${agua ? 'float w = sin(vP.x * 1.7 + uTiempo * 1.6) * sin(vP.z * 1.3 - uTiempo * 1.2) + sin((vP.x + vP.z) * 0.9 + uTiempo * 0.8) * 0.5; col *= 0.9 + w * 0.08; col += vec3(0.6, 0.8, 1.0) * smoothstep(1.15, 1.45, w) * 0.18 * max(s, 0.2);' : ''}
  col = mix(col, col * vec3(0.92, 0.9, 1.0), uVacio);
  float f = smoothstep(uLejos * 0.55, uLejos, vD);
  gl_FragColor = vec4(mix(col, uNiebla, f), ${agua ? '0.78' : '1.0'}); }`;
export let matOpaco, matAgua;

export function iniciarMotor() {
  const c = crearAtlas();
  atlas = new THREE.CanvasTexture(c); atlas.magFilter = THREE.NearestFilter; atlas.minFilter = THREE.NearestFilter; atlas.generateMipmaps = false;
  U.uMapa.value = atlas;
  matOpaco = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS(false) });
  matAgua = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS(true), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  crearCielo();
  ajustar(); addEventListener('resize', ajustar);
}
function ajustar() { const w = innerWidth, h = innerHeight; render.setSize(w, h, false); lienzo.style.width = w + 'px'; lienzo.style.height = h + 'px'; camara.aspect = w / h; camara.updateProjectionMatrix(); }

// ---------- mallas de trozos ----------
const mallas = new Map();
export function ponerMalla(cx, cz, op, ag) {
  quitarMalla(cx, cz);
  const m = { };
  for (const [nom, datos, mat] of [['op', op, matOpaco], ['ag', ag, matAgua]]) {
    if (!datos.i.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(datos.p, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(datos.u, 2));
    g.setAttribute('luz', new THREE.BufferAttribute(datos.l, 3));
    g.setIndex(new THREE.BufferAttribute(datos.i, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx * 16 + 8, 64, cz * 16 + 8), 70);
    const me = new THREE.Mesh(g, mat); me.matrixAutoUpdate = false; if (nom === 'ag') me.renderOrder = 2;
    escena.add(me); m[nom] = me;
  }
  mallas.set(cx + ',' + cz, m);
}
export function quitarMalla(cx, cz) {
  const m = mallas.get(cx + ',' + cz); if (!m) return;
  for (const me of Object.values(m)) { escena.remove(me); me.geometry.dispose(); }
  mallas.delete(cx + ',' + cz);
}
export function quitarTodas() { for (const key of [...mallas.keys()]) { const [a, b] = key.split(',').map(Number); quitarMalla(a, b); } }
export const hayMalla = (cx, cz) => mallas.has(cx + ',' + cz);

// ---------- cielo ----------
let cielo, sol, luna, estrellas, nubes, nubesTex;
const colDia = new THREE.Color(0x78a8ff), colTarde = new THREE.Color(0xff8a5c), colNoche = new THREE.Color(0x050714), colVacio = new THREE.Color(0x141214), colDestello = new THREE.Color(0xe45dff);
function crearCielo() {
  const g = new THREE.SphereGeometry(500, 24, 12);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { arriba: { value: new THREE.Color() }, abajo: { value: new THREE.Color() }, vacio: { value: 0 } },
    vertexShader: 'varying float h; varying vec3 dir; void main(){ dir = normalize(position); h = dir.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 arriba; uniform vec3 abajo; uniform float vacio; varying float h; varying vec3 dir; float hs(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); } void main(){ vec3 c = mix(abajo, arriba, smoothstep(-0.1, 0.5, h)); if (vacio > 0.5) { vec3 a = abs(dir); vec2 uv = a.x > a.y && a.x > a.z ? dir.yz / a.x : a.y > a.z ? dir.xz / a.y : dir.xy / a.z; vec2 cel = mod(floor((uv * 0.5 + 0.5) * 128.0), 16.0) + floor(uv * 0.0); float n = hs(vec3(cel, 3.0)); float n2 = hs(vec3(cel + 31.0, 5.0)); c = arriba * 0.55 + vec3(0.157) * (0.15 + 0.6 * n * n2 + 0.25 * n); } gl_FragColor = vec4(c, 1.0); }' });
  cielo = new THREE.Mesh(g, m); cielo.renderOrder = -10; escena.add(cielo);
  const disco = (c1, c2, tam) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, c1); gr.addColorStop(0.35, c1); gr.addColorStop(0.45, c2); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthWrite: false, fog: false, transparent: true })); s.scale.set(tam, tam, 1); s.renderOrder = -9; return s; };
  sol = disco('#fff8d0', 'rgba(255,200,80,0.5)', 90); luna = disco('#e8f0ff', 'rgba(160,200,255,0.4)', 60);
  escena.add(sol, luna);
  const pos = []; for (let i = 0; i < 700; i++) { const v = new THREE.Vector3().randomDirection(); if (v.y < -0.1) v.y = -v.y; pos.push(v.x * 450, v.y * 450, v.z * 450); }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  estrellas = new THREE.Points(ge, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, depthWrite: false }));
  estrellas.renderOrder = -9; escena.add(estrellas);
  // nubes: textura de manchas que se desplaza
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const v = Math.sin(i * 0.31) * Math.cos(j * 0.27) + Math.sin((i + j) * 0.13) + Math.sin(i * 0.07 - j * 0.11) * 1.3; if (v > 0.9) { x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(i, j, 1, 1); } }
  nubesTex = new THREE.CanvasTexture(cv); nubesTex.magFilter = THREE.NearestFilter; nubesTex.wrapS = nubesTex.wrapT = THREE.RepeatWrapping; nubesTex.repeat.set(6, 6);
  nubes = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshBasicMaterial({ map: nubesTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.8, fog: false }));
  nubes.rotation.x = -Math.PI / 2; escena.add(nubes);
}
// hora: 0..1 (0 = amanecer, 0.25 mediodía, 0.5 anochecer, 0.75 medianoche)
export function cieloHora(hora, vacio, bajoAgua) {
  const a = hora * Math.PI * 2; const alto = Math.sin(a);
  let dia = THREE.MathUtils.clamp(alto * 2.2 + 0.35, 0.12, 1);
  const cA = new THREE.Color(), cB = new THREE.Color();
  if (vacio) { // luz baja y plana; cada ~30 s un destello morado que dura unos segundos
    const t = performance.now() / 1000 % 30, f = t < 7 ? Math.sin(t / 7 * Math.PI) ** 2 : 0;
    dia = 0.5 + f * 0.14; cA.copy(colVacio).lerp(colDestello, f * 0.35); cB.set(0x0d0a10); }
  else {
    cA.copy(colNoche).lerp(colDia, (dia - 0.12) / 0.88);
    const tarde = Math.max(0, 1 - Math.abs(alto) * 4);
    cB.copy(cA).lerp(colTarde, tarde * 0.8); cB.lerp(new THREE.Color(0xd8ecff), dia > 0.8 ? 0.5 : 0.15);
  }
  U.uDia.value = dia; U.uVacio.value = vacio ? 1 : 0; U.uTiempo.value = performance.now() / 1000 % 1000;
  cielo.material.uniforms.vacio.value = vacio ? 1 : 0; cielo.material.uniforms.arriba.value.copy(cA); cielo.material.uniforms.abajo.value.copy(cB);
  U.uNiebla.value.copy(bajoAgua ? new THREE.Color(0x0f3a7a) : cB);
  cielo.position.copy(camara.position);
  sol.visible = luna.visible = !vacio; nubes.visible = !vacio;
  sol.position.set(Math.cos(a) * 400, Math.sin(a) * 400, 60).add(camara.position);
  luna.position.set(-Math.cos(a) * 400, -Math.sin(a) * 400, -60).add(camara.position);
  estrellas.position.copy(camara.position); estrellas.material.opacity = vacio ? 0 : THREE.MathUtils.clamp(1 - dia * 1.6, 0, 1);
  nubes.position.set(camara.position.x, 112, camara.position.z); nubes.material.color.setScalar(0.25 + dia * 0.75);
  nubesTex.offset.set(camara.position.x / 1200 * 6 + performance.now() / 400000, -camara.position.z / 1200 * 6);
  return dia;
}

// ---------- marco del bloque apuntado y grietas ----------
export const marco = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 }));
marco.visible = false; escena.add(marco);
const grietasTex = []; for (let n = 0; n < 8; n++) { const cv = document.createElement('canvas'); cv.width = cv.height = 16; const x = cv.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0.75)'; let s = 7; for (let i = 0; i < (n + 1) * 7; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; x.fillRect(s % 16, (s >> 8) % 16, 1, 1); } const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; grietasTex.push(t); }
export const grietas = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: grietasTex[0] }));
grietas.visible = false; escena.add(grietas);
export function ponerGrieta(etapa) { grietas.material.map = grietasTex[Math.max(0, Math.min(7, etapa))]; grietas.material.needsUpdate = true; }
