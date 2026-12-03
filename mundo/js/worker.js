// Worker: genera trozos (16x16x128), calcula luz (sol + lámparas) y construye las mallas.
import { BLOQ, B, texCara } from './bloques.js';
import { semilla, generar, CS, H, idx } from './gen.js';

let UV = {}, DIM = 0;
const trozos = new Map();     // "cx,cz" → Uint8Array
let cambios = new Map();      // "cx,cz" → Map(i → id)   (lo editado por los jugadores)
const k = (cx, cz) => cx + ',' + cz;
const cola = []; const pendMalla = new Set();

const ALTO = new Float32Array(256).fill(1);
const TR = new Uint8Array(256), OP = new Uint8Array(256), LUZ = new Uint8Array(256), CRUZ = new Uint8Array(256), LIQ = new Uint8Array(256);
for (const b of BLOQ) if (b) { TR[b.id] = b.transp ? 1 : 0; OP[b.id] = b.id && !b.transp ? 1 : 0; LUZ[b.id] = b.luz | 0; CRUZ[b.id] = b.cruz ? 1 : 0; LIQ[b.id] = b.liquido ? 1 : 0; ALTO[b.id] = b.liquido ? (b.flujo ? 0.1 + b.flujo * 0.1 : 0.875) : (b.alto || 1); }
OP[0] = 0; TR[0] = 1;

function datos(cx, cz) {
  const key = k(cx, cz); let d = trozos.get(key);
  if (!d) {
    d = generar(DIM, cx, cz);
    const c = cambios.get(key); if (c) for (const [i, id] of c) d[i] = id;
    trozos.set(key, d);
    const copia = d.slice(); postMessage({ t: 'datos', cx, cz, d: copia }, [copia.buffer]);
  }
  return d;
}

// ---------- región acolchada: trozo + 8 bloques alrededor ----------
const P = 8, W = CS + 2 * P, WW = W * W, N = WW * H;
const reg = new Uint8Array(N), sol = new Uint8Array(N), lam = new Uint8Array(N);
const cola2 = new Int32Array(N * 2);
const pid = (x, y, z) => x + z * W + y * WW;

function cargarRegion(cx, cz) {
  for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
    const d = datos(cx + ox, cz + oz);
    const za = Math.max(0, P + oz * CS), zb = Math.min(W, P + oz * CS + CS);
    const xs = Math.max(0, P + ox * CS), xe = Math.min(W, P + ox * CS + CS);
    for (let y = 0; y < H; y++) for (let z = za; z < zb; z++) {
      const lz = z - P - oz * CS, base = y * WW + z * W, sb = y * 256 + lz * CS;
      for (let x = xs; x < xe; x++) reg[base + x] = d[sb + x - P - ox * CS];
    }
  }
}

function luces() {
  sol.fill(0); lam.fill(0);
  let n = 0;
  // sol: columnas desde arriba
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    for (let y = H - 1; y >= 0; y--) { const i = pid(x, y, z), id = reg[i]; if (id && !CRUZ[id]) break; sol[i] = 15; cola2[n++] = i; }
  }
  propagar(sol, n);
  n = 0;
  for (let i = 0; i < N; i++) { const l = LUZ[reg[i]]; if (l) { lam[i] = l; cola2[n++] = i; } }
  propagar(lam, n);
}
function propagar(L, n) {
  let h = 0;
  while (h < n) {
    const i = cola2[h++], v = L[i] - 1; if (v <= 0) continue;
    const x = i % W, z = ((i / W) | 0) % W, y = (i / WW) | 0;
    if (x > 0) { const j = i - 1; if (TR[reg[j]] && L[j] < v) { L[j] = v; cola2[n++] = j; } }
    if (x < W - 1) { const j = i + 1; if (TR[reg[j]] && L[j] < v) { L[j] = v; cola2[n++] = j; } }
    if (z > 0) { const j = i - W; if (TR[reg[j]] && L[j] < v) { L[j] = v; cola2[n++] = j; } }
    if (z < W - 1) { const j = i + W; if (TR[reg[j]] && L[j] < v) { L[j] = v; cola2[n++] = j; } }
    if (y > 0) { const j = i - WW; if (TR[reg[j]] && L[j] < v) { L[j] = v; cola2[n++] = j; } }
    if (y < H - 1) { const j = i + WW; if (TR[reg[j]] && L[j] < v) { L[j] = v; cola2[n++] = j; } }
    if (n > cola2.length - 8) n = cola2.length - 8;
  }
}

// ---------- malla ----------
const CARAS = [ // normal, esquina, u, v, sombra, cara(0 arriba 1 abajo 2 lado)
  [[0, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0], 1.0, 0],
  [[0, -1, 0], [0, 0, 0], [1, 0, 0], [0, 0, 1], 0.5, 1],
  [[1, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.8, 2],
  [[-1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 1, 0], 0.8, 2],
  [[0, 0, 1], [0, 0, 1], [1, 0, 0], [0, 1, 0], 0.65, 2],
  [[0, 0, -1], [0, 0, 0], [0, 1, 0], [1, 0, 0], 0.65, 2],
];
const AOV = [0.45, 0.65, 0.83, 1];
class Buf { constructor() { this.p = []; this.u = []; this.l = []; this.i = []; this.n = 0; }
  out() { return { p: new Float32Array(this.p), u: new Float32Array(this.u), l: new Float32Array(this.l), i: new Uint32Array(this.i) }; } }

function uvDe(nombre, s, t) { const q = UV[nombre] || [0, 0, 0.01, 0.01]; const e = 0.004; s = s * (1 - 2 * e) + e; t = t * (1 - 2 * e) + e; return [q[0] + s * q[2], 1 - (q[1] + (1 - t) * q[3])]; }

function mallar(cx, cz) {
  cargarRegion(cx, cz); luces();
  const op = new Buf(), ag = new Buf();
  const ox = cx * CS - P, oz = cz * CS - P;
  for (let y = 0; y < H; y++) for (let z = P; z < P + CS; z++) for (let x = P; x < P + CS; x++) {
    const i = pid(x, y, z), id = reg[i]; if (!id) continue;
    const b = BLOQ[id]; if (!b || !b.tex) continue;
    if (CRUZ[id]) { cruz(op, x + ox, y, z + oz, b.tex[0], sol[i], lam[i]); continue; }
    const liq = LIQ[id], buf = liq ? ag : op;
    const bajo = liq ? (LIQ[reg[i + WW]] ? 1 : ALTO[id]) : ALTO[id];
    for (let f = 0; f < 6; f++) {
      const [nrm, esq, u, v, sombra, cara] = CARAS[f];
      const nx = x + nrm[0], ny = y + nrm[1], nz = z + nrm[2];
      let vec = 0;
      if (ny >= 0 && ny < H) vec = reg[pid(nx, ny, nz)]; else if (ny < 0) vec = B.LECHO;
      if (OP[vec] && !(bajo < 1 && f === 0)) continue;
      if (vec === id && (TR[id])) continue;
      if (liq && vec && !CRUZ[vec] && f !== 0) continue;
      if (liq && f === 0 && vec && LIQ[vec]) continue;
      const tex = cara === 0 ? b.tex[0] : cara === 1 ? (b.tex[2] || b.tex[0]) : (b.tex[1] || b.tex[0]);
      const base = buf.n; const aos = [];
      for (let q = 0; q < 4; q++) {
        const a = q === 1 || q === 2 ? 1 : 0, c = q >= 2 ? 1 : 0;
        const vx = esq[0] + u[0] * a + v[0] * c, vy = esq[1] + u[1] * a + v[1] * c, vz = esq[2] + u[2] * a + v[2] * c;
        // vecinos para AO y luz suave
        const su = a ? 1 : -1, sv = c ? 1 : -1;
        let ao = 3, ls = 0, lb = 0, cnt = 0;
        if (ny >= 0 && ny < H) {
          const fi = pid(nx, ny, nz); ls += sol[fi]; lb += lam[fi]; cnt++;
          const s1 = [nx + u[0] * su, ny + u[1] * su, nz + u[2] * su], s2 = [nx + v[0] * sv, ny + v[1] * sv, nz + v[2] * sv], co = [nx + u[0] * su + v[0] * sv, ny + u[1] * su + v[1] * sv, nz + u[2] * su + v[2] * sv];
          const o = p => (p[1] < 0 || p[1] >= H) ? 0 : OP[reg[pid(p[0], p[1], p[2])]];
          const a1 = o(s1), a2 = o(s2), a3 = o(co);
          ao = a1 && a2 ? 0 : 3 - a1 - a2 - a3;
          for (const p of [s1, s2, co]) if (p[1] >= 0 && p[1] < H) { const j = pid(p[0], p[1], p[2]); if (TR[reg[j]]) { ls += sol[j]; lb += lam[j]; cnt++; } }
        } else { ls = ny >= H ? 15 : 0; cnt = 1; }
        aos.push(ao);
        let py = y + vy; if (bajo < 1 && vy === 1) py = y + bajo;
        buf.p.push(x + ox + vx, py, z + oz + vz);
        let s, t;
        if (cara === 0 || cara === 1) { s = vx; t = vz; } else if (nrm[0]) { s = nrm[0] > 0 ? 1 - vz : vz; t = vy; } else { s = nrm[2] > 0 ? vx : 1 - vx; t = vy; }
        if (bajo < 1 && cara === 2 && vy === 1) t = bajo;
        const [uu, vv] = uvDe(tex, s, t); buf.u.push(uu, vv);
        buf.l.push(ls / cnt / 15, lb / cnt / 15, AOV[ao] * sombra);
      }
      if (aos[0] + aos[2] < aos[1] + aos[3]) buf.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      else buf.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      buf.n += 4;
    }
  }
  const o = op.out(), a = ag.out();
  postMessage({ t: 'malla', cx, cz, op: o, ag: a }, [o.p.buffer, o.u.buffer, o.l.buffer, o.i.buffer, a.p.buffer, a.u.buffer, a.l.buffer, a.i.buffer]);
}
function cruz(buf, x, y, z, tex, s, l) {
  const d = 0.15;
  const quads = [[[d, 0, d], [1 - d, 0, 1 - d]], [[1 - d, 0, d], [d, 0, 1 - d]]];
  for (const [a, b] of quads) for (const lado of [0, 1]) {
    const base = buf.n; const pa = lado ? b : a, pb = lado ? a : b;
    const vs = [[pa[0], 0, pa[2], 0, 0], [pb[0], 0, pb[2], 1, 0], [pb[0], 1, pb[2], 1, 1], [pa[0], 1, pa[2], 0, 1]];
    for (const [vx, vy, vz, ss, tt] of vs) { buf.p.push(x + vx, y + vy * 0.9, z + vz); const [uu, vv] = uvDe(tex, lado ? 1 - ss : ss, tt); buf.u.push(uu, vv); buf.l.push(s / 15, l / 15, 0.9); }
    buf.i.push(base, base + 1, base + 2, base, base + 2, base + 3); buf.n += 4;
  }
}

function procesar() {
  let hechos = 0;
  while (cola.length && hechos < 2) {
    const [cx, cz] = cola.shift(); const key = k(cx, cz);
    if (!pendMalla.has(key)) continue; pendMalla.delete(key);
    mallar(cx, cz); hechos++;
  }
  if (cola.length) setTimeout(procesar, 0);
}
function encolar(cx, cz, urgente) {
  const key = k(cx, cz);
  if (urgente) { mallar(cx, cz); pendMalla.delete(key); return; }
  if (pendMalla.has(key)) return; pendMalla.add(key); cola.push([cx, cz]);
  if (cola.length === 1) setTimeout(procesar, 0);
}

onmessage = e => {
  const m = e.data;
  if (m.t === 'init') {
    UV = m.uv; DIM = m.dim; semilla(m.semilla); trozos.clear(); cola.length = 0; pendMalla.clear();
    cambios = new Map(); for (const key in (m.cambios || {})) cambios.set(key, new Map(m.cambios[key]));
    postMessage({ t: 'listo' });
  } else if (m.t === 'pedir') {
    for (const [cx, cz] of m.lista) encolar(cx, cz, false);
  } else if (m.t === 'set') {
    const { x, y, z, id } = m; const cx = Math.floor(x / CS), cz = Math.floor(z / CS), lx = x - cx * CS, lz = z - cz * CS;
    const key = k(cx, cz); const d = trozos.get(key); const i = idx(lx, y, lz);
    if (d) d[i] = id;
    if (!cambios.has(key)) cambios.set(key, new Map()); cambios.get(key).set(i, id);
    // remallar este trozo ya y los vecinos que comparten luz/borde
    encolar(cx, cz, true);
    const ancho = (LUZ[id] || (m.antes && LUZ[m.antes])) ? 15 : 8;
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const dx = ox > 0 ? CS - 1 - lx : ox < 0 ? lx : 0, dz = oz > 0 ? CS - 1 - lz : oz < 0 ? lz : 0;
      const dist = Math.max(dx, dz); if (dist >= ancho || !trozos.has(k(cx + ox, cz + oz))) continue;
      encolar(cx + ox, cz + oz, dist === 0 && Math.abs(ox) + Math.abs(oz) === 1);
    }
  } else if (m.t === 'quitar') {
    for (const [cx, cz] of m.lista) { const key = k(cx, cz); trozos.delete(key); pendMalla.delete(key); }
  }
};
